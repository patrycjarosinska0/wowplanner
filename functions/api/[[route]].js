async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders }
  });
}

function getVoterIdentity(request) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const m = cookieHeader.match(/(?:^|;\s*)wow_voter_id=([a-zA-Z0-9_-]{8,80})/);
  if (m && m[1]) return { voterKey: m[1], setCookie: null };

  const hdr = (request.headers.get("X-Voter-Id") || "").trim();
  const validHdr = /^[a-zA-Z0-9_-]{8,80}$/.test(hdr) ? hdr : null;
  const voterKey = validHdr || crypto.randomUUID();
  const isHttps = request.url.startsWith("https://");
  const setCookie = `wow_voter_id=${voterKey}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly${isHttps ? "; Secure" : ""}`;
  return { voterKey, setCookie };
}

async function verifyAdminPin(db, pin) {
  if (!pin) return false;
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'admin_pin_hash'").first();
  const expected = row ? row.value : await sha256("wow_admin_pin_2026");
  const actual = await sha256(`wow_admin_pin_${pin}`);
  return actual === expected;
}

async function getCustomHeroes(db) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'custom_heroes'").first();
  if (!row || !row.value) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const db = env.DB;
  if (!db) return json({ error: "D1 database binding DB is not configured" }, 500);

  const route = Array.isArray(params.route) ? params.route.join("/") : (params.route || "");
  const method = request.method.toUpperCase();

  try {
    // 1. GET /api/players
    if (method === "GET" && route === "players") {
      const pRows = await db.prepare("SELECT data FROM players ORDER BY id ASC").all();
      const cRows = await db.prepare("SELECT player_id FROM passcodes").all();
      const customHeroes = await getCustomHeroes(db);
      const players = (pRows.results || []).map(r => JSON.parse(r.data));
      const claimedIds = (cRows.results || []).map(r => r.player_id);
      return json({ players, claimedIds, customHeroes });
    }

    // 2. POST /api/pin/verify
    if (method === "POST" && route === "pin/verify") {
      const { pin } = await request.json();
      const ok = await verifyAdminPin(db, String(pin || "").trim());
      return json({ ok }, ok ? 200 : 403);
    }

    // 3. POST /api/pin/change
    if (method === "POST" && route === "pin/change") {
      const { currentPin, newPin } = await request.json();
      if (!(await verifyAdminPin(db, String(currentPin || "").trim()))) {
        return json({ error: "Invalid current PIN" }, 403);
      }
      const cleanNew = String(newPin || "").trim();
      if (cleanNew.length < 4) return json({ error: "PIN must be at least 4 characters" }, 400);
      const hash = await sha256(`wow_admin_pin_${cleanNew}`);
      await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('admin_pin_hash', ?)").bind(hash).run();
      return json({ ok: true });
    }

    // 4. Admin routes (require X-Admin-Pin header)
    if (route.startsWith("admin/")) {
      const pin = request.headers.get("X-Admin-Pin") || "";
      if (!(await verifyAdminPin(db, pin.trim()))) {
        return json({ error: "Invalid R4/R5 PIN" }, 403);
      }

      if (method === "POST" && route === "admin/heroes") {
        const { name } = await request.json();
        const clean = String(name || "").trim().slice(0, 40);
        if (clean.length < 2) return json({ error: "Hero name must be at least 2 characters." }, 400);
        const list = await getCustomHeroes(db);
        if (!list.some(h => h.toLowerCase() === clean.toLowerCase())) {
          list.push(clean);
          await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('custom_heroes', ?)")
            .bind(JSON.stringify(list)).run();
        }
        return json({ ok: true, customHeroes: list });
      }

      if (method === "POST" && route === "admin/player") {
        const player = await request.json();
        if (!player || !player.name) return json({ error: "Missing player name" }, 400);
        if (!player.id) {
          const maxRow = await db.prepare("SELECT COALESCE(MAX(id), 0) AS m FROM players").first();
          player.id = (maxRow?.m || 0) + 1;
        }
        await db.prepare("INSERT OR REPLACE INTO players (id, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)")
          .bind(Number(player.id), JSON.stringify(player)).run();
        return json({ ok: true, player });
      }

      if (method === "POST" && route === "admin/bulk") {
        const { players: list } = await request.json();
        if (!Array.isArray(list)) return json({ error: "Expected players array" }, 400);
        const stmts = list.map(p =>
          db.prepare("INSERT OR REPLACE INTO players (id, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)")
            .bind(Number(p.id), JSON.stringify(p))
        );
        if (stmts.length) await db.batch(stmts);
        return json({ ok: true, count: stmts.length });
      }

      if (method === "DELETE" && route.startsWith("admin/player/")) {
        const id = Number(route.split("/")[2]);
        await db.prepare("DELETE FROM players WHERE id = ?").bind(id).run();
        await db.prepare("DELETE FROM passcodes WHERE player_id = ?").bind(id).run();
        return json({ ok: true });
      }

      if (method === "POST" && route.startsWith("admin/reset-passcode/")) {
        const id = Number(route.split("/")[2]);
        await db.prepare("DELETE FROM passcodes WHERE player_id = ?").bind(id).run();
        return json({ ok: true });
      }

      if (method === "POST" && route.startsWith("admin/suggestions/") && route.endsWith("/status")) {
        const id = Number(route.split("/")[2]);
        const { status } = await request.json();
        const allowed = ["Open", "Planned", "Done"];
        if (!allowed.includes(status)) return json({ error: "Invalid status" }, 400);
        await db.prepare("UPDATE suggestions SET status = ? WHERE id = ?").bind(status, id).run();
        return json({ ok: true });
      }

      if (method === "DELETE" && route.startsWith("admin/suggestions/")) {
        const id = Number(route.split("/")[2]);
        await db.batch([
          db.prepare("DELETE FROM suggestion_votes WHERE suggestion_id = ?").bind(id),
          db.prepare("DELETE FROM suggestions WHERE id = ?").bind(id)
        ]);
        return json({ ok: true });
      }
    }

    // 4b. Public Suggestions Box routes (open to all players)
    if (method === "GET" && route === "suggestions") {
      const { voterKey, setCookie } = getVoterIdentity(request);
      const sRows = await db.prepare(
        "SELECT id, author, is_anonymous, category, message, status, upvotes, COALESCE(downvotes, 0) AS downvotes, created_at FROM suggestions ORDER BY id DESC"
      ).all();
      const vRows = await db.prepare(
        "SELECT suggestion_id, vote FROM suggestion_votes WHERE voter_key = ?"
      ).bind(voterKey).all().catch(() => ({ results: [] }));
      const myVotes = {};
      for (const r of (vRows.results || [])) {
        myVotes[String(r.suggestion_id)] = r.vote;
      }
      return json({ suggestions: sRows.results || [], myVotes }, 200, setCookie ? { "Set-Cookie": setCookie } : {});
    }

    if (method === "POST" && route === "suggestions") {
      const { isAnonymous, gameId, passcode, category, message } = await request.json();
      const msg = String(message || "").trim();
      if (msg.length < 3) return json({ error: "Please write at least 3 characters." }, 400);
      if (msg.length > 1000) return json({ error: "Suggestion is too long (max 1000 characters)." }, 400);

      const anon = isAnonymous ? 1 : 0;
      let cleanAuthor = "Anonymous";

      if (!anon) {
        const cleanGameId = String(gameId || "").trim();
        const cleanPass = String(passcode || "").trim();
        if (!cleanGameId || !cleanPass) {
          return json({ error: "To post personally, enter your Player ID and personal passcode (or switch to Anonymous)." }, 400);
        }
        // Look up player by Player ID
        const pRows = await db.prepare("SELECT id, data FROM players").all();
        let matched = null;
        for (const r of (pRows.results || [])) {
          const p = JSON.parse(r.data);
          if (p.playerId && String(p.playerId).trim() === cleanGameId) {
            matched = p;
            break;
          }
        }
        if (!matched) {
          return json({ error: `Player ID ${cleanGameId} not found. Register via "Update My Info" first or post anonymously.` }, 404);
        }
        const passRow = await db.prepare("SELECT hash FROM passcodes WHERE player_id = ?").bind(Number(matched.id)).first();
        if (!passRow) {
          return json({ error: `Profile "${matched.name}" hasn't set a personal passcode yet. Set one in "Update My Info" first.` }, 403);
        }
        const attempt = await sha256(`wow_salt_${matched.id}_${cleanPass}`);
        if (attempt !== passRow.hash) {
          return json({ error: "Incorrect personal passcode for that Player ID." }, 403);
        }
        cleanAuthor = matched.name;
      }

      const allowedCats = ["Feature Request", "Feedback", "SVS / Strategy", "Bug / Fix", "General"];
      const cleanCat = allowedCats.includes(category) ? category : "General";

      const res = await db.prepare(
        "INSERT INTO suggestions (author, is_anonymous, category, message, status, upvotes, downvotes, created_at) VALUES (?, ?, ?, ?, 'Open', 0, 0, CURRENT_TIMESTAMP)"
      ).bind(cleanAuthor, anon, cleanCat, msg).run();

      const created = await db.prepare(
        "SELECT id, author, is_anonymous, category, message, status, upvotes, COALESCE(downvotes, 0) AS downvotes, created_at FROM suggestions WHERE id = ?"
      ).bind(res.meta?.last_row_id).first();
      return json({ ok: true, suggestion: created }, 201);
    }

    if (method === "POST" && route.startsWith("suggestions/") && (route.endsWith("/upvote") || route.endsWith("/vote"))) {
      const id = Number(route.split("/")[1]);
      if (!id) return json({ error: "Invalid suggestion ID" }, 400);
      const { voterKey, setCookie } = getVoterIdentity(request);
      const extraHeaders = setCookie ? { "Set-Cookie": setCookie } : {};

      const sug = await db.prepare("SELECT id, upvotes, COALESCE(downvotes, 0) AS downvotes FROM suggestions WHERE id = ?").bind(id).first();
      if (!sug) return json({ error: "Suggestion not found" }, 404, extraHeaders);

      let clientPrev = "";
      let nextDir = "up";
      if (route.endsWith("/vote")) {
        const body = await request.json().catch(() => ({}));
        clientPrev = body.prev === "up" || body.prev === "down" ? body.prev : "";
        if (body.dir === "up" || body.dir === "down") {
          nextDir = body.dir;
        } else if (body.dir === "" || body.dir === null) {
          nextDir = "";
        } else {
          nextDir = "up";
        }
      }

      const existing = await db.prepare(
        "SELECT vote FROM suggestion_votes WHERE suggestion_id = ? AND voter_key = ?"
      ).bind(id, voterKey).first();

      let effectivePrev = "";
      if (existing && (existing.vote === "up" || existing.vote === "down")) {
        effectivePrev = existing.vote;
      } else if (
        (clientPrev === "up" && Number(sug.upvotes) > 0) ||
        (clientPrev === "down" && Number(sug.downvotes) > 0)
      ) {
        // Legacy pre-table vote migration so users can change or undo an earlier vote
        effectivePrev = clientPrev;
      }

      let upDelta = 0;
      let downDelta = 0;
      if (effectivePrev !== nextDir) {
        if (effectivePrev === "up") upDelta -= 1;
        if (effectivePrev === "down") downDelta -= 1;
        if (nextDir === "up") upDelta += 1;
        if (nextDir === "down") downDelta += 1;

        const stmts = [];
        if (nextDir === "up" || nextDir === "down") {
          stmts.push(
            db.prepare(
              "INSERT OR REPLACE INTO suggestion_votes (suggestion_id, voter_key, vote, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)"
            ).bind(id, voterKey, nextDir)
          );
        } else {
          stmts.push(
            db.prepare("DELETE FROM suggestion_votes WHERE suggestion_id = ? AND voter_key = ?").bind(id, voterKey)
          );
        }
        stmts.push(
          db.prepare(
            "UPDATE suggestions SET upvotes = MAX(0, COALESCE(upvotes, 0) + ?), downvotes = MAX(0, COALESCE(downvotes, 0) + ?) WHERE id = ?"
          ).bind(upDelta, downDelta, id)
        );
        await db.batch(stmts);
      }

      const updated = await db.prepare("SELECT id, upvotes, COALESCE(downvotes, 0) AS downvotes FROM suggestions WHERE id = ?").bind(id).first();
      return json({
        ok: true,
        id,
        upvotes: updated ? updated.upvotes : 0,
        downvotes: updated ? updated.downvotes : 0,
        myVote: nextDir
      }, 200, extraHeaders);
    }

    // 5. Player Self-Service routes (Option A: Player ID + Personal Passcode)
    if (method === "POST" && route === "self/register") {
      const { gameId, name, passcode } = await request.json();
      const cleanId = String(gameId || "").trim();
      const cleanName = String(name || "").trim().slice(0, 60);
      const pass = String(passcode || "").trim();

      if (cleanId.length < 5) return json({ error: "Please enter a valid in-game Player ID (at least 5 characters)." }, 400);
      if (cleanName.length < 2) return json({ error: "Please enter your in-game nickname (at least 2 characters)." }, 400);
      if (pass.length < 4) return json({ error: "Passcode must be at least 4 characters." }, 400);

      const allRows = await db.prepare("SELECT id, data FROM players").all();
      let maxId = 0;
      for (const r of (allRows.results || [])) {
        if (r.id > maxId) maxId = r.id;
        const p = JSON.parse(r.data);
        if (p.playerId && String(p.playerId).trim() === cleanId) {
          return json({ error: `Player ID ${cleanId} is already registered to "${p.name}". Go back and sign in with your ID.` }, 409);
        }
      }

      const newId = maxId + 1;
      const newPlayer = {
        id: newId,
        name: cleanName,
        sheetName: "",
        playerId: cleanId,
        rank: "R1",
        rankTitle: "R1 · Da Forgot",
        power: 0,
        fc: "",
        infCamp: "",
        mmCamp: "",
        lanCamp: "",
        tInf: "",
        tLan: "",
        tMm: "",
        heroes: {},
        svsStatus: "",
        svsSlots: {},
        svsUpdatedMonth: "",
        notes: ""
      };

      const hash = await sha256(`wow_salt_${newId}_${pass}`);
      await db.batch([
        db.prepare("INSERT INTO players (id, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)")
          .bind(newId, JSON.stringify(newPlayer)),
        db.prepare("INSERT INTO passcodes (player_id, hash, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)")
          .bind(newId, hash)
      ]);
      return json({ ok: true, player: newPlayer }, 201);
    }

    if (method === "POST" && route === "self/claim") {
      const { playerIdNum, bindGameId, passcode } = await request.json();
      const id = Number(playerIdNum);
      const pass = String(passcode || "").trim();
      if (!id || pass.length < 4) return json({ error: "Passcode must be at least 4 characters" }, 400);

      const existingPass = await db.prepare("SELECT player_id FROM passcodes WHERE player_id = ?").bind(id).first();
      if (existingPass) return json({ error: "This profile already has a passcode set" }, 409);

      const pRow = await db.prepare("SELECT data FROM players WHERE id = ?").bind(id).first();
      if (!pRow) return json({ error: "Player not found" }, 404);
      const player = JSON.parse(pRow.data);

      if (bindGameId && !player.playerId) {
        player.playerId = String(bindGameId).trim();
        await db.prepare("UPDATE players SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          .bind(JSON.stringify(player), id).run();
      }

      const hash = await sha256(`wow_salt_${id}_${pass}`);
      await db.prepare("INSERT INTO passcodes (player_id, hash, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)")
        .bind(id, hash).run();
      return json({ ok: true, player });
    }

    if (method === "POST" && route === "self/verify") {
      const { playerIdNum, passcode } = await request.json();
      const id = Number(playerIdNum);
      const row = await db.prepare("SELECT hash FROM passcodes WHERE player_id = ?").bind(id).first();
      if (!row) return json({ error: "No passcode set for this profile" }, 404);
      const attempt = await sha256(`wow_salt_${id}_${String(passcode || "").trim()}`);
      if (attempt !== row.hash) return json({ ok: false, error: "Incorrect passcode" }, 403);
      return json({ ok: true });
    }

    if (method === "POST" && route === "self/update") {
      const { playerIdNum, passcode, updates } = await request.json();
      const id = Number(playerIdNum);
      const row = await db.prepare("SELECT hash FROM passcodes WHERE player_id = ?").bind(id).first();
      if (!row) return json({ error: "Profile not claimed" }, 403);
      const attempt = await sha256(`wow_salt_${id}_${String(passcode || "").trim()}`);
      if (attempt !== row.hash) return json({ error: "Incorrect passcode" }, 403);

      const pRow = await db.prepare("SELECT data FROM players WHERE id = ?").bind(id).first();
      if (!pRow) return json({ error: "Player not found" }, 404);
      const player = JSON.parse(pRow.data);

      // Players CAN update their own nickname, NEVER their Player ID, internal id, or alliance rank
      const allowed = [
        "name", "power", "fc", "svsStatus", "svsUpdatedMonth", "svsByMonth",
        "tInf", "tLan", "tMm", "infCamp", "lanCamp", "mmCamp",
        "heroes", "svsSlots", "notes"
      ];
      for (const k of allowed) {
        if (updates && updates[k] !== undefined) {
          if (k === "name") {
            const cleanName = String(updates.name || "").trim().slice(0, 60);
            if (cleanName.length >= 2) player.name = cleanName;
          } else {
            player[k] = updates[k];
          }
        }
      }

      await db.prepare("UPDATE players SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(JSON.stringify(player), id).run();
      return json({ ok: true, player });
    }

    if (method === "POST" && route === "self/change-passcode") {
      const { playerIdNum, currentPasscode, newPasscode } = await request.json();
      const id = Number(playerIdNum);
      const row = await db.prepare("SELECT hash FROM passcodes WHERE player_id = ?").bind(id).first();
      if (!row) return json({ error: "Profile not claimed" }, 403);
      const attempt = await sha256(`wow_salt_${id}_${String(currentPasscode || "").trim()}`);
      if (attempt !== row.hash) return json({ error: "Incorrect current passcode" }, 403);
      const cleanNew = String(newPasscode || "").trim();
      if (cleanNew.length < 4) return json({ error: "Passcode must be at least 4 characters" }, 400);
      const newHash = await sha256(`wow_salt_${id}_${cleanNew}`);
      await db.prepare("UPDATE passcodes SET hash = ?, updated_at = CURRENT_TIMESTAMP WHERE player_id = ?")
        .bind(newHash, id).run();
      return json({ ok: true });
    }

    return json({ error: "Not found" }, 404);
  } catch (err) {
    return json({ error: err.message || "Server error" }, 500);
  }
}
