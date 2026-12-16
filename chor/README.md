# Chor Raja Sipahi

The chit game for four friends on four phones. One person starts a room, the others join with their name and the 4-letter room code.

- Rules: Raja 1000, Mantri 800, Sipahi 500, Chor 0. The Raja announces, the Sipahi guesses the Chor. A wrong guess swaps the Sipahi's and the Chor's points.
- Sync: Supabase Realtime broadcast and presence (no tables, nothing stored on the server). The host's phone runs the rules; each chit is encrypted for its owner.
- Files: index.html, style.css, logic.js (rules), net.js (room sync), app.js (screens), sw.js (keeps files fresh), vendor/supabase.js (supabase-js 2.120.1, MIT).
