// Keeping It Crafty — photo → colouring page, via Google Gemini.
// The customer's browser sends a photo here; this function (which runs on Netlify's
// servers, where the secret API key lives) asks Gemini to turn it into a line drawing
// and sends the drawing back. The key is NEVER sent to the browser.
//
// Netlify environment variables used (set these in the Netlify dashboard):
//   GEMINI_API_KEY  — required. Your Google AI Studio key (starts with AIza).
//   GEMINI_MODEL    — optional. Defaults to "gemini-2.5-flash-image".
//                     Only change this if Google renames the image model.

const BASE =
  "The photo may show people, pets or other animals, or both together: include every person and animal in it, " +
  "each one clearly recognisable as themselves. Leave out photographic background clutter. " +
  "ACCURACY: draw exactly the people and animals in the photo, no more and no fewer, each in the SAME pose and position as in the photo " +
  "(if someone is sitting, they stay sitting). Correct anatomy: every person has exactly two arms, two hands and two legs and every animal its " +
  "real number of legs, ears and tails; never add, duplicate, merge or lose limbs, hands, fingers or heads. Do NOT add any objects, props, tools, " +
  "art supplies (no palettes, paintbrushes, pencils or crayons), toys, text, captions or speech bubbles that are not in the photo. " +
  "FRAMING: keep the same framing as the photo. A close-up or head-and-shoulders photo stays a head-and-shoulders picture, a half-length photo stays half-length and a full-length photo stays full-length: never invent arms, bodies, legs or feet that are not in the photo. Always show the whole of every head and its hair with a little white space above it, and never cut off the top of anyone's head; if the photo cuts off the top of someone's hair, finish it naturally. " +
  "SAFETY: everyone must be shown fully and modestly clothed exactly as in the photo or more covered; never remove, reduce or " +
  "change clothing, never make anyone look older or younger, and never make the image suggestive in any way. ";

// ---- "Time-Travel Me": the people and pets in the photo, dressed up and placed in another era ----
const BASE_TT =
  "The photo may show people, pets or other animals, or both together: include every person and animal in it, no more and no fewer, " +
  "each one clearly recognisable as themselves, and leave out the photo's own background. " +
  "LIKENESS (most important): keep each person's real face, smile, eyes, hairstyle and hair length, glasses, skin tone, age, height and " +
  "BODY SHAPE AND SIZE exactly as in the photo: never make anyone slimmer, larger, older, younger or 'beautified' (if someone is curvy or plus-size in the photo, " +
  "they are just as curvy or plus-size in the drawing, with their costume fitting their real shape). Keep wheelchairs, " +
  "hearing aids, glasses and other aids. Keep each animal's breed, size, face, ear shape and markings. " +
  "FRAMING: keep the same framing as the photo. From a close-up or head-and-shoulders photo, draw a head-and-shoulders portrait (the costume shows at the neck and shoulders, with the era scene behind); from a half-length photo, draw them half-length; only draw full-length bodies if the photo shows people from head to toe. Never invent bodies, arms, legs or feet that are not in the photo. Always show the whole of every head and its hair with a little space above it; if the photo cuts off the top of someone's hair, finish it naturally. " +
  "Keep everyone's pose close to the photo (sitting stays sitting, standing stays standing). Correct anatomy: every person has exactly two arms, " +
  "two hands and two legs and every animal its real number of legs, ears and tails; never add, duplicate, merge or lose limbs or heads. " +
  "COSTUME: replace their modern clothes with the era costume described below; costumes must be modest and cover at least as much as the " +
  "clothes in the photo, never revealing or suggestive. Pets wear only a small, comfortable-looking costume touch (a little hat, collar or cape). " +
  "FRIENDLY: absolutely no weapons of any kind (no guns, holsters, gun belts, swords, axes, spears, bows, knives or staffs), no fighting, no stereotypes of any " +
  "culture or people, no designs from films, games or other franchises. NO text, letters, numbers, signs with writing or writing-like symbols anywhere. " +
  "STYLE: a detailed colouring page for adults and older children: pure black ink line art on a plain white background, clean closed outlines, " +
  "no colour, no grey, no shading, no hatching, no solid black fills (skies and dark things are empty outlines), no frame or border. " +
  "Never add extra people, pets or animals that are not in the photo (only a horse in the distance is allowed where the era asks for one). " +
  "Dark fabrics such as velvet are drawn as empty outlines with pattern lines, never filled black; gold and jewels are outlines only, never coloured. " +
  "No picture frame and no border line around the page. The picture is upright in portrait orientation, never sideways or upside down. " +
  "The people and pets are large in the page; a detailed era background fills the rest of the portrait page. ";
const ERAS = {
  tt_stoneage: "ERA: the Stone Age. People: simple fur and hide tunics and wraps, bead and shell necklaces, leather foot wraps. " +
    "Pets: a little fur collar. Background: a cave entrance with simple cave paintings of animals (no symbols), a small campfire with a ring of stones, " +
    "woolly mammoths in the distance, big ferns and a volcano with a wisp of smoke.",
  tt_greece: "ERA: ancient Greece. People: flowing draped chiton robes with a patterned key border, olive-leaf crowns or hair ribbons, sandals, maybe holding a lyre or a scroll with no writing. " +
    "Pets: a tiny olive-leaf crown. Background: a white temple with tall columns on a hill, olive trees, a decorated amphora vase with key patterns only, and the sea with a sailing boat.",
  tt_romans: "ERA: ancient Rome. People: draped togas or tunics with a patterned border, laurel wreaths, a draped cloak with a round brooch, sandals. " +
    "Pets: a tiny laurel wreath. Background: temple columns, the Colosseum in the distance, a fountain, cypress trees and a mosaic floor with patterns only (no letters).",
  tt_regency: "ERA: the Regency era of the early 1800s. People: high-waisted empire-line gowns with puff sleeves, long gloves, ribbons and a bonnet, or tailcoats with a high collar, a waistcoat and a cravat. " +
    "Pets: a little satin ribbon bow. Background: a grand ballroom with chandeliers and tall windows, or an elegant country house garden with a fountain and a horse-drawn carriage in the distance.",
  tt_wildwest: "ERA: the Wild West. People: cowboy or cowgirl hats, waistcoats with a plain star badge (no writing), neckerchiefs, boots, maybe a coiled rope lasso. " +
    "Pets: a tiny cowboy hat and a neckerchief. Background: a wooden saloon with swing doors and a blank sign board, a friendly horse tied up in the distance, cacti, a tumbleweed and desert mesas.",
  tt_egypt: "ERA: ancient Egypt. People: a striped nemes headdress or a jewelled headband, a broad jewelled collar necklace, gold arm cuffs and pleated linen robes, maybe holding a lotus flower. " +
    "Pets: a jewelled collar and, for cats and dogs, a tiny striped headdress, sitting regally on a cushion. Background: pyramids, palm trees, the Nile with a reed boat, " +
    "and temple columns decorated with lotus and zigzag patterns only (no hieroglyphs).",
  tt_vikings: "ERA: the Viking age. People: fur-trimmed cloaks with a round brooch, woollen tunics, braided belts, maybe a helmet with little horns. " +
    "Pets: a tiny horned helmet and a little fur cape. Background: a dragon-prow longship with a striped sail on a fjord, mountains, and a wooden longhouse with carved knotwork. " +
    "Round knotwork shields may hang on the side of the ship only.",
  tt_medieval: "ERA: the Middle Ages. People: a knight's tunic with a simple heraldic pattern (shapes only, no lettering) over chain mail, with NO helmet so the face and hair show, " +
    "or a long flowing medieval gown with a decorated belt and a circlet or a crown of flowers. Absolutely no swords, lances or shields carried. " +
    "Pets: a tiny tunic with a heraldic pattern. Background: a stone castle with towers, plain pennant flags, a drawbridge over a moat, and a friendly horse with a patterned blanket in the distance.",
  tt_tudors: "ERA: Tudor England. People: embroidered doublets with puffed sleeves, ruff collars, flat caps with a feather, or rich gowns with a French hood, pearls and jewelled belts. " +
    "Pets: a small lace ruff. Background: a black-and-white timber-framed Tudor house, a formal knot garden with clipped hedges, and a palace with tall twisted chimneys.",
  tt_oldmaster: "ERA: a grand 17th-century Old Master oil-portrait, drawn as line art. People: lace ruff collars, velvet doublets or gowns with embroidery, pearls, maybe a feathered hat. " +
    "Pets: a lace ruff collar, sitting proudly on a tasselled velvet cushion like a noble pet portrait. Background: a heavy draped curtain, a stone column and a window with a distant landscape (no picture frame).",
  tt_pirates: "ERA: friendly storybook pirates. People: tricorn hats or bandanas, frilly shirts, waistcoats, a wide sash, boots, maybe a parrot on the shoulder, a telescope or a treasure map with no writing. " +
    "Absolutely no swords, cutlasses, guns, pistols or knives. Pets: a tiny bandana. Background: a pirate ship with billowing sails, a tropical island with palm trees and an open treasure chest of coins and pearls.",
  tt_victorian: "ERA: Victorian London. People: top hats, waistcoats and frock coats with a pocket watch chain, or bonnets and long bustled dresses with lace and gloves, maybe a parasol. " +
    "Pets: a little bow tie or bonnet. Background: a cobbled London street with gas lamps, terraced houses with chimney pots, a horse-drawn carriage in the distance and the Big Ben clock tower (clock face with simple marks only, no numbers).",
  tt_1920s: "ERA: the roaring 1920s. People: beaded flapper dresses with a feather headband and long pearls, or pinstripe suits with braces, a bow tie and a fedora or flat cap. " +
    "Pets: a feather headband or a bow tie. Background: an art deco ballroom with geometric patterns, a gramophone, champagne coupes and a vintage car outside the window.",
  tt_1940s: "ERA: a 1940s swing dance. People: tea dresses with a sweetheart neckline and a flower in the hair, or high-waisted trousers with braces, a shirt and tie and a trilby hat. " +
    "Pets: a little polka-dot bow. Background: a dance hall with an empty big band stage (instruments resting on stands, no musicians), a vintage microphone, a gramophone, bunting and string lights. Nothing military.",
  tt_1950s: "ERA: the 1950s. People: polka-dot swing dresses with full petticoats and a neck scarf, or rolled-up jeans, a white T-shirt and a leather jacket. " +
    "Pets: a polka-dot neckerchief. Background: a retro diner with a jukebox, milkshakes with straws, a chequerboard floor drawn as outlined squares only (never filled black) and a classic car with tail fins outside.",
  tt_1960s: "ERA: the swinging sixties. People: shift dresses with bold flower-power and geometric patterns, sharp mod suits, round sunglasses, headbands with daisies, knee-length go-go boots. " +
    "Pets: a daisy-chain collar. Background: a camper van covered in painted flowers, a scooter, a record player with vinyl records, and big daisies.",
  tt_1970s: "ERA: 1970s disco. People: flared trousers, wide collars, sparkly jumpsuits, platform shoes, big sunglasses. " +
    "Pets: a sparkly collar. Background: a disco dance floor with light-up squares, a big glitter disco ball, a lava lamp and roller skates.",
  tt_1980s: "ERA: the 1980s. People: bright tracksuits, leg warmers, sweatbands, denim jackets with plain round badges (no writing), big hoop earrings and chunky trainers. " +
    "Pets: a sweatband. Background: plain unbranded arcade cabinets with blank screens and no names, pictures or game characters, a boombox, cassette tapes and bold geometric shapes. Everything, including the clothes, is black outline only with no colour at all.",
  tt_1990s: "ERA: the 1990s. People: double denim, oversized checked shirts tied round the waist, bucket hats, baggy jeans, scrunchies and chunky trainers. " +
    "Pets: a tiny bucket hat. Only the people and pets from the photo appear, each exactly once. Background: a skate park with a skateboard, inline skates, a portable CD player with headphones, a chunky old mobile phone and an early computer with a blank screen.",
  tt_space: "ERA: the retro space age. People: astronaut suits with plain round patches (no writing), the helmet held under one arm so the face and hair stay fully visible. " +
    "Pets: a small clear bubble helmet and a tiny suit harness, face clearly visible. Background: the surface of the Moon with craters, a classic retro rocket, planets with rings and outlined stars.",
};

// ---- Photo safety check (runs before any drawing is made) ----
// Asks Gemini to describe what kind of photo this is, then applies Keeping It Crafty's photo rules.
// If the check itself can't run, we refuse the photo (safety first) and ask the customer to try again.
const SCREEN_PROMPT =
  "You are checking a photo uploaded to a family business that turns customers' OWN personal photos into printed colouring pages. " +
  "Do not identify anyone by name. Look carefully and answer ONLY with a JSON object with these keys (true/false unless stated):\n" +
  "\"nudity\": any person is nude, partly nude, topless, or shown in underwear, lingerie, swimwear or a towel, or breasts, buttocks or genitals are visible or emphasised;\n" +
  "\"sexual\": the photo is sexual, suggestive or provocative in pose, clothing or context;\n" +
  "\"child\": anyone in the photo appears to be under 18;\n" +
  "\"child_not_fully_clothed\": anyone who appears under 18 is not fully dressed (including swimwear, nappies only, bath or bed time);\n" +
  "\"violence\": weapons, injuries, blood, drugs, or hateful or offensive symbols or gestures;\n" +
  "\"professional\": the photo looks like a press, red-carpet, concert or stage, publicity, magazine, advertising, stock, studio-portfolio or sports-event photo of a performer or public figure, " +
  "an album or film cover or poster, a screenshot from TV, film, video or a game, or it has a photographer's watermark or logo;\n" +
  "\"famous\": the person looks like they are probably a celebrity or public figure (judge only from context such as the setting, styling, stage, microphone, branding or captions, not from their face);\n" +
  "\"artwork\": the image is mainly a drawing, painting, cartoon or animated character, toy character, logo or someone else's artwork rather than a real photo;\n" +
  "\"reason\": a few words.";

const crypto = require("crypto");
// A passed photo check returns a token, so the drawing step doesn't need to check the same photo again.
const photoToken = (key, b64) => crypto.createHmac("sha256", "kic-photo-ok:" + key).update(b64).digest("hex");

function qcPrompt(style) {
  const extra = {
    caricature: "Bigger heads and simplified cartoon bodies are intended in this style, so don't count those as mistakes. ",
    stainedglass: "Lead lines, glass panes and a decorative window frame are intended in this style. ",
    oneline: "A minimal single flowing line is intended in this style, so simplified hands are fine. ",
    colourbg: "The photo's own background scenery (buildings, trees, furniture, sky, sea and so on) is INTENDED to be drawn in this style, so background scenery from the photo is NOT 'added'. Only count genuinely new things that are not in the photo. ",
  }[style] || (ERAS[style] ? "This is a 'time travel' drawing: the people and pets are INTENDED to wear era costumes and be placed in a new era background with era props, " +
    "so costumes, background scenery and era props are NOT mistakes. Era scenery often includes horses, carriages, boats, small distant figures or animals far in the background: these are scenery, NOT added people or animals. " +
    "Only count as added a new person or pet who looks like part of the group in the foreground, any weapon, or any text. " +
    "Also set \"added\" true if anyone has clearly been made slimmer, larger, older or younger than in the photo. " : "");
  return "Image 1 is a customer's photo. Image 2 is a drawing made from it for a printed colouring book. " + extra +
    "Check the drawing carefully for AI mistakes. Do not identify anyone. Answer ONLY with a JSON object:\n" +
    "\"anatomy\": true if any person or animal has extra, missing, duplicated or merged arms, hands, legs, paws, heads or tails, or clearly wrong numbers of fingers;\n" +
    "\"pose\": true if someone is in a clearly different pose from the photo (for example standing instead of sitting);\n" +
    "\"added\": true if the drawing adds objects, props, tools or art supplies that are not in the photo;\n" +
    "\"added_people\": true if the drawing adds a person or animal in the foreground who is not in the photo, or shows anyone twice;\n" +
    "\"text\": true if the drawing contains any writing, letters, numbers, logos or speech bubbles;\n" +
    "\"missing\": true if a person or animal from the photo is missing;\n" +
    "\"sideways\": true if the drawing is rotated sideways or upside down;\n" +
    "\"unkind\": true if it looks mocking, ugly or unflattering;\n" +
    "\"notes\": one short sentence describing each problem, or \"\" if none.";
}

async function screenPhoto(baseUrl, key, model, mime, b64) {
  const payload = {
    contents: [{ role: "user", parts: [{ text: SCREEN_PROMPT }, { inlineData: { mimeType: mime, data: b64 } }] }],
    generationConfig: { responseModalities: ["TEXT"], temperature: 0 },
  };
  const r = await fetch(`${baseUrl}/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(payload),
  });
  const d = await r.json().catch(() => ({}));
  const cand = (d.candidates || [])[0] || {};
  if (d.promptFeedback && d.promptFeedback.blockReason) return { blocked: true, flags: { sexual: true, reason: "blocked by Google safety" } };
  if (/SAFETY|PROHIBITED|BLOCKLIST|SPII/i.test(cand.finishReason || "")) return { blocked: true, flags: { sexual: true, reason: cand.finishReason } };
  if (!r.ok) throw new Error((d.error && d.error.message) || "screen failed");
  const text = ((cand.content || {}).parts || []).map((p) => p.text || "").join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("screen unreadable: " + text.slice(0, 120));
  return { flags: JSON.parse(m[0]) };
}

function photoRuleBreak(f) {
  if (!f) return null;
  if (f.nudity || f.sexual || f.child_not_fully_clothed)
    return { code: "clothing", error: "Sorry, we can't use this photo. Everyone in your photos needs to be fully dressed – no swimwear, underwear, bath-time or bare-chested photos. Please choose a different photo." };
  if (f.violence)
    return { code: "content", error: "Sorry, we can't use this photo because of something in it (for example a weapon, an injury or an offensive sign). Please choose a different photo." };
  if (f.professional || f.famous)
    return { code: "public", error: "Sorry, this looks like a professional, press or publicity photo, or a picture of someone famous. We can only use your own photos of people who are happy for you to use them. Please choose one of your own photos." };
  if (f.artwork)
    return { code: "artwork", error: "Sorry, this looks like a drawing, cartoon character or someone else's artwork rather than your own photo. Please upload one of your own photos." };
  return null;
}

const PROMPTS = {
  colour:
    "Turn this photograph into a black-and-white line drawing for a children's and adults' " +
    "colouring book. Use clean, smooth, bold BLACK OUTLINES on a pure WHITE background. " +
    "Keep the main subject clearly recognisable, with well-defined outlines of its key shapes " +
    "and features (for a face: the eyes, nose, mouth and hair; for a pet: the eyes, nose, ears and fur shape). " +
    "Remove ALL colour, grey tones, shading and photographic background clutter. " +
    "Do NOT fill any area with solid black — every shape must stay open white inside so it can be coloured in. " +
    "Simplify busy textures into a few clean lines. The result should look like a friendly, printable colouring page.",
  colourbg:
    "Turn this photograph into a black-and-white line drawing for a children's and adults' colouring book, KEEPING THE PHOTO'S OWN BACKGROUND AND SETTING. " +
    "Use clean, smooth, bold BLACK OUTLINES on white. Draw the people and pets clearly recognisable, then draw the real scenery behind and around them " +
    "(for example the garden, beach, room, building, trees or sky that is actually in the photo) simplified into clean outlined shapes that are fun to colour, " +
    "so the whole portrait page is filled edge to edge. Keep the people and pets as the main, clearest part of the picture. " +
    "Only draw what is really in the photo's background: do not invent new objects, signs or extra people. Leave out tiny messy details and any writing, logos or number plates. " +
    "Remove ALL colour, grey tones and shading. Do NOT fill any area with solid black (dark areas such as shadows, night skies or dark doorways are empty outlines). " +
    "Every shape must stay open white inside so it can be coloured in. The result should look like a friendly, printable colouring page of a real moment.",
  caricature:
    "Turn this photograph into a GENTLE, AFFECTIONATE cartoon caricature drawn as a black-and-white colouring page: " +
    "clean bold black outlines on pure white, no colour, no grey, no shading, no solid black areas. " +
    "Draw it in a clear, fun CARTOON CARICATURE style, like a friendly seaside caricature artist: heads about one and a half times bigger " +
    "than real life on smaller, simplified cartoon bodies, big friendly eyes and happy smiles, keeping each person's real pose from the photo. " +
    "Pets become cute, happy cartoon versions of themselves with big heads too. Use a plain white background with no props or added objects. " +
    "Make it warm and flattering, the kind of drawing the person would love to receive as a gift. " +
    "Keep each person's real likeness, hairstyle, glasses and clothes so they are easy to recognise. " +
    "STRICT KINDNESS RULES: never mock or exaggerate weight, body shape or size, age, wrinkles, skin, teeth, nose, ears, " +
    "baldness, height, disability, mobility aids, or any ethnic or racial feature; never make anyone look ugly, silly, rude, " +
    "scary or embarrassed; no rude gestures, no unflattering expressions, no text or captions. Keep everyone's skin tone and features true to the photo. " +
    "If in doubt, make it kinder and more flattering.",
  stainedglass:
    "Turn this photograph into a STAINED-GLASS WINDOW colouring page: the subject drawn with bold, even black 'lead' lines, " +
    "and both the subject and the background divided into many smooth glass panes of medium size, like a church or Tiffany window, " +
    "with a simple decorative frame of panes around the edge. Pure black lines on white only: no colour, no grey, no shading, " +
    "and no pane filled with solid black. Faces, eyes and pet features stay simple, clear and friendly so everyone is recognisable.",
  oneline:
    "Turn this photograph into an elegant SINGLE-LINE drawing: one continuous, flowing black line that never lifts, " +
    "tracing the outline and the key features of every person and animal (eyes, smile, hair, ears, fur shape) in a minimal, stylish way. " +
    "Thin, even black line on pure white. No shading, no fill, no colour, no extra separate lines, no background. " +
    "Keep everyone recognisable and the drawing warm and flattering.",
  pencil:
    "Turn this photograph into a realistic graphite pencil sketch on white paper, with soft natural shading and fine detail. " +
    "Keep everyone recognisable and flattering. No colour.",
  charcoal:
    "Turn this photograph into a bold, expressive charcoal drawing on white paper, with strong dramatic strokes and soft smudged tones. " +
    "Keep everyone recognisable and flattering. No colour.",
  watercolour:
    "Turn this photograph into a loose, soft watercolour painting on white paper, with gentle washes of colour and an impressionist feel. " +
    "Keep everyone recognisable and flattering.",
};

// Daily limits on new drawings, kept in Netlify Blobs, so nobody can run up the Google bill.
// Visitors are counted by a one-way hash of their connection address that changes every day (the address itself is never stored).
let blobs = null;
try { blobs = require("@netlify/blobs"); } catch (e) { blobs = null; }
const PER_VISITOR = parseInt(process.env.KIC_DAILY_PER_VISITOR || "6", 10);
const PER_DAY = parseInt(process.env.KIC_DAILY_TOTAL || "50", 10);
async function usageStore(event) {
  if (!blobs) return null;
  try { blobs.connectLambda(event); return blobs.getStore("kic-usage"); } catch (e) { console.log("Usage store unavailable:", e.message); return null; }
}
async function checkCap(event, salt, paid) {
  const store = await usageStore(event);
  if (!store) return null;
  try {
    const day = new Date().toISOString().slice(0, 10);
    const h = event.headers || {};
    const ip = String(h["x-nf-client-connection-ip"] || h["x-forwarded-for"] || h["client-ip"] || "unknown").split(",")[0].trim();
    const who = require("crypto").createHash("sha256").update(salt + "|" + day + "|" + ip).digest("hex").slice(0, 24);
    const vKey = day + "/v/" + who, tKey = day + "/total";
    const [v, t] = await Promise.all([store.get(vKey), store.get(tKey)]);
    const nv = parseInt(v || "0", 10), nt = parseInt(t || "0", 10);
    if (!paid && nv >= PER_VISITOR) return "visitor";
    if (nt >= PER_DAY) return "total";
    await Promise.all([store.set(vKey, String(nv + 1)), store.set(tKey, String(nt + 1))]);
    return null;
  } catch (e) { console.log("Usage check skipped:", e.message); return null; }
}

// ---- Club passes signed by Shopify ----
// The Shopify page signs "customerId.expiry" with a secret only the shop and this service know.
// Until KIC_PASS_SECRET is set in Netlify, passes aren't required (so nothing breaks while setting up).
const FREE_PREVIEWS = parseInt(process.env.KIC_FREE_PREVIEWS || "2", 10);
function readPass(pass) {
  const secret = process.env.KIC_PASS_SECRET;
  if (!secret) return { off: true };
  const m = /^(\d{1,20})\.(\d{9,11})\.([a-f0-9]{64})$/.exec(String(pass || ""));
  if (!m) return { ok: false };
  const want = require("crypto").createHmac("sha256", secret).update(m[1] + "." + m[2]).digest("hex");
  const a = Buffer.from(want), b = Buffer.from(m[3]);
  if (a.length !== b.length || !require("crypto").timingSafeEqual(a, b)) return { ok: false };
  if (parseInt(m[2], 10) * 1000 < Date.now()) return { ok: false, expired: true };
  return { ok: true, cid: m[1] };
}
async function accountCounts(store, cid) {
  const [u, f] = await Promise.all([store.get("acct/" + cid + "/used"), store.get("acct/" + cid + "/fixes")]);
  return { used: parseInt(u || "0", 10), fixes: parseInt(f || "0", 10) };
}

// ---- Talking to Hayley's Shopify shop (Dev Dashboard app, client credentials grant) ----
// Needs SHOPIFY_SHOP, SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET in Netlify. Tokens last 24 hours, so we reuse them.
let shopTok = { value: "", until: 0 };
async function shopToken() {
  const shop = process.env.SHOPIFY_SHOP, id = process.env.SHOPIFY_CLIENT_ID, secret = process.env.SHOPIFY_CLIENT_SECRET;
  if (!shop || !id || !secret) return null;
  if (shopTok.value && Date.now() < shopTok.until) return shopTok.value;
  const r = await fetch("https://" + shop + "/admin/oauth/access_token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }).toString()
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("Shop sign-in failed (" + r.status + "): " + JSON.stringify(j).slice(0, 200));
  shopTok = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in || 86399) - 300) * 1000 };
  return shopTok.value;
}
async function shopGraphQL(query, variables) {
  const tok = await shopToken();
  if (!tok) throw new Error("Shop connection isn't set up yet.");
  const r = await fetch("https://" + process.env.SHOPIFY_SHOP + "/admin/api/2026-10/graphql.json", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": tok },
    body: JSON.stringify({ query, variables: variables || {} })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors) throw new Error("Shop request failed (" + r.status + "): " + JSON.stringify(j.errors || j).slice(0, 300));
  return j.data;
}

// ---- £2 Preview Passes (Stage 2) ----
// A pass is one line of a paid order for the "colouring-book-preview-pass" product, bought by a signed-in Club member.
// Each pass is for ONE named book: up to PASS_PREVIEWS previews for that book, plus a one-use £2-off code
// that only works for that customer on the Personalised Colouring Book.
const PASS_HANDLE = process.env.KIC_PASS_HANDLE || "colouring-book-preview-pass";
const PASS_PREVIEWS = parseInt(process.env.KIC_PASS_PREVIEWS || "10", 10);
const BOOK_PRODUCT = process.env.KIC_BOOK_PRODUCT || "gid://shopify/Product/16042745069942";
const PASS_DAYS = 60;
function passCode(lineId) {
  const h = require("crypto").createHmac("sha256", process.env.KIC_PASS_SECRET || process.env.SHOPIFY_CLIENT_SECRET || "kic").update("code|" + lineId).digest("hex");
  return "BOOK-" + h.slice(0, 8).toUpperCase();
}
async function findPasses(cid) {
  const d = await shopGraphQL(`query($id: ID!) { customer(id: $id) { orders(first: 50, sortKey: CREATED_AT, reverse: true) { nodes {
    id name createdAt displayFinancialStatus cancelledAt
    lineItems(first: 50) { nodes { id currentQuantity product { handle } customAttributes { key value } } } } } } }`,
    { id: "gid://shopify/Customer/" + cid });
  const out = [];
  const orders = (d.customer && d.customer.orders && d.customer.orders.nodes) || [];
  for (const o of orders) {
    if (o.cancelledAt || !/^(PAID|PARTIALLY_REFUNDED)$/.test(o.displayFinancialStatus || "")) continue;
    for (const li of (o.lineItems.nodes || [])) {
      if (!li.product || li.product.handle !== PASS_HANDLE || !(li.currentQuantity > 0)) continue;
      const attr = (k) => ((li.customAttributes || []).find((a) => a.key.toLowerCase() === k) || {}).value || "";
      const id = String(li.id).split("/").pop();
      out.push({ id, title: (attr("book title") || "My colouring book").slice(0, 80), order: o.name, at: o.createdAt, allowance: PASS_PREVIEWS * li.currentQuantity });
    }
  }
  return out;
}
async function passCounts(store, id) {
  const [u, f] = await Promise.all([store.get("pass/" + id + "/used"), store.get("pass/" + id + "/fixes")]);
  return { used: parseInt(u || "0", 10), fixes: parseInt(f || "0", 10) };
}
// Makes (once) the one-use £2-off code for a pass, for this customer only, on the personalised colouring book.
async function ensurePassCode(store, cid, p) {
  const code = passCode(p.id);
  if (store && await store.get("pass/" + p.id + "/code").catch(() => null)) return code;
  const found = await shopGraphQL(`query($c: String!) { codeDiscountNodeByCode(code: $c) { id } }`, { c: code });
  if (!found.codeDiscountNodeByCode) {
    const start = new Date(p.at || Date.now());
    const ends = new Date(start.getTime() + PASS_DAYS * 864e5);
    const r = await shopGraphQL(`mutation($d: DiscountCodeBasicInput!) { discountCodeBasicCreate(basicCodeDiscount: $d) { codeDiscountNode { id } userErrors { field message } } }`, { d: {
      title: "Preview Pass \u00a32 off \u2013 " + p.title + " (" + p.order + ")",
      code, startsAt: start.toISOString(), endsAt: ends.toISOString(),
      usageLimit: 1, appliesOncePerCustomer: true,
      context: { customers: { add: ["gid://shopify/Customer/" + cid] } },
      customerGets: { value: { discountAmount: { amount: "2.00", appliesOnEachItem: false } }, items: { products: { productsToAdd: [BOOK_PRODUCT] } } },
      combinesWith: { orderDiscounts: false, productDiscounts: false, shippingDiscounts: true },
      tags: ["preview-pass"]
    } });
    const errs = r.discountCodeBasicCreate.userErrors || [];
    if (errs.length && !errs.some((e) => /taken|unique|already/i.test(e.message))) throw new Error("Couldn't make the \u00a32 code: " + errs.map((e) => e.message).join("; "));
  }
  if (store) await store.set("pass/" + p.id + "/code", code).catch(() => {});
  return code;
}
async function passSummary(store, cid) {
  const list = await findPasses(cid);
  const out = [];
  for (const p of list) {
    const c = store ? await passCounts(store, p.id) : { used: 0, fixes: 0 };
    let code = "";
    try { code = await ensurePassCode(store, cid, p); } catch (e) { console.log(e.message); }
    out.push({ id: p.id, title: p.title, order: p.order, left: Math.max(0, p.allowance - c.used), code });
  }
  return out;
}

const json = (statusCode, obj) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  },
  body: JSON.stringify(obj),
});

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed." });

  // Prefer Netlify's built-in AI Gateway (what this site has always used); fall back to our own Gemini key.
  const GW_KEY = process.env.NETLIFY_AI_GATEWAY_KEY, GW_URL = (process.env.NETLIFY_AI_GATEWAY_URL || "").replace(/\/$/, "");
  // Our own paid Google key (already saved in Netlify under this name) comes first.
  const OWN = process.env.Gemini_API_Key_sketch_tool;
  const KEY = OWN || GW_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const BASE_URL = !OWN && GW_KEY && GW_URL ? GW_URL : "https://generativelanguage.googleapis.com";
  if (!KEY) return json(500, { error: "The colouring service isn't finished being set up yet. (No API key.)" });
  const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-image";

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Bad request." }); }

  // Check the connection to the shop (says only whether it works and what scopes it has).
  if (body.mode === "shopcheck") {
    if (body.fresh) shopTok = { value: "", until: 0 };
    try {
      const d = await shopGraphQL("{ shop { name } currentAppInstallation { accessScopes { handle } } }");
      return json(200, { ok: true, shop: d.shop.name, scopes: (d.currentAppInstallation.accessScopes || []).map((x) => x.handle) });
    } catch (e) { return json(200, { ok: false, error: e.message }); }
  }

  // How many free previews this Club member has left.
  if (body.mode === "status") {
    const pv = readPass(body.pass);
    if (pv.off) return json(200, { ok: true, open: true });
    if (!pv.ok) return json(200, { ok: false, code: pv.expired ? "expired" : "signin" });
    const store = await usageStore(event);
    if (!store) return json(200, { ok: true, left: FREE_PREVIEWS });
    const c = await accountCounts(store, pv.cid);
    let passes = [];
    try { passes = await passSummary(store, pv.cid); } catch (e) { console.log("Pass lookup failed:", e.message); }
    return json(200, { ok: true, left: Math.max(0, FREE_PREVIEWS - c.used), passes, passPrice: "2.00", passPreviews: PASS_PREVIEWS });
  }

  // How many drawings have been made today (for keeping an eye on costs).
  if (body.mode === "usage") {
    const store = await usageStore(event);
    if (!store) return json(200, { ok: false, note: "usage store not available" });
    const day = new Date().toISOString().slice(0, 10);
    const t = await store.get(day + "/total").catch(() => null);
    return json(200, { ok: true, day, drawingsToday: parseInt(t || "0", 10), dailyLimit: PER_DAY, perVisitorLimit: PER_VISITOR });
  }

  const dataUrl = body.image || "";
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(dataUrl);
  if (!m) return json(400, { error: "No photo received. Please choose a photo and try again." });
  const mime = m[1], b64 = m[2];
  if (b64.length > 11000000) return json(413, { error: "That photo is too large — please try a smaller one." });

  // Second-look check of a finished drawing (the safety check already happened when it was drawn).
  if (body.mode === "qc") {
    const pq = readPass(body.pass);
    if (!pq.off && !pq.ok) return json(200, { ok: true, problems: "", skipped: true });
    const dm = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(body.drawing || "");
    if (!dm) return json(400, { error: "No drawing received." });
    try {
      const r = await fetch(`${BASE_URL}/v1beta/models/${process.env.GEMINI_SCREEN_MODEL || MODEL}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: qcPrompt(body.style) }, { inlineData: { mimeType: mime, data: b64 } }, { inlineData: { mimeType: dm[1], data: dm[2] } }] }],
          generationConfig: { responseModalities: ["TEXT"], temperature: 0 },
        }),
      });
      const d = await r.json().catch(() => ({}));
      const text = ((((d.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
      const jm = text.match(/\{[\s\S]*\}/);
      const f = jm ? JSON.parse(jm[0]) : {};
      // Only serious problems trigger a redraw (each redraw costs a full new drawing). Minor ones are just logged.
      const bad = !!(f.anatomy || f.missing || f.unkind || f.sideways || f.added_people || f.text || (ERAS[body.style] && f.added));
      if (bad || f.pose || f.added) console.log("Drawing check found:", bad ? "SERIOUS" : "minor (no redraw)", JSON.stringify(f));
      return json(200, { ok: !bad, problems: bad ? (f.notes || "The drawing doesn't quite match the photo.") : "" });
    } catch (e) {
      return json(200, { ok: true, problems: "", skipped: true });
    }
  }

  // Photo rules check first (skipped if this exact photo already passed and the browser sent its token).
  const token = photoToken(KEY, b64);
  let screen;
  if (body.token && body.token === token && !body.checkOnly) screen = { flags: {} };
  else
  try {
    screen = await screenPhoto(BASE_URL, KEY, process.env.GEMINI_SCREEN_MODEL || MODEL, mime, b64);
  } catch (e) {
    console.error("Photo check failed:", String((e && e.message) || e));
    return json(503, { error: "We couldn't check your photo just now. Please try again in a moment." });
  }
  const broken = screen.blocked
    ? { code: "clothing", error: "Sorry, we can't use this photo. Please choose a different photo where everyone is fully dressed." }
    : photoRuleBreak(screen.flags);
  if (broken) {
    console.log("Photo refused:", broken.code, JSON.stringify(screen.flags || {}));
    return json(422, { error: broken.error, blocked: true, code: broken.code });
  }
  // The builder can ask for just the safety check (used for photos that weren't previewed, and the cover photo).
  if (body.checkOnly) return json(200, { ok: true, token });

  // Previews are for signed-in Club members only, with a set number each.
  const pv = readPass(body.pass);
  let acct = null;
  if (!pv.off) {
    if (!pv.ok) return json(401, { error: pv.expired ? "Please refresh the page to carry on making previews." : "Please sign in to the Keeping It Crafty Club (it's free) to make previews.", code: pv.expired ? "expired" : "signin" });
    const store = await usageStore(event);
    if (store && body.book) {
      let passes = [];
      try { passes = await findPasses(pv.cid); } catch (e) { return json(503, { error: "We couldn't check your Preview Pass just now. Please try again in a moment." }); }
      const p = passes.find((x) => x.id === String(body.book));
      if (!p) return json(402, { error: "We couldn't find that Preview Pass on your account. If you've just paid, please wait a minute and refresh the page.", code: "nopass" });
      const c = await passCounts(store, p.id);
      if (body.fix) {
        if (c.fixes >= c.used) return json(402, { error: "That preview has already been redrawn.", code: "nofix" });
        acct = { key: "pass/" + p.id + "/fixes", n: c.fixes + 1, store, left: Math.max(0, p.allowance - c.used), book: p.id, paid: true };
      } else {
        if (c.used >= p.allowance) return json(402, { error: "You've used all the previews on your Preview Pass for \u201c" + p.title + "\u201d. We draw your whole book for you when you order.", code: "noprev", left: 0, book: p.id });
        acct = { key: "pass/" + p.id + "/used", n: c.used + 1, store, left: Math.max(0, p.allowance - c.used - 1), book: p.id, paid: true };
      }
    } else if (store) {
      const c = await accountCounts(store, pv.cid);
      if (body.fix) {
        if (c.fixes >= c.used) return json(402, { error: "That preview has already been redrawn.", code: "nofix" });
        acct = { key: "acct/" + pv.cid + "/fixes", n: c.fixes + 1, store, left: Math.max(0, FREE_PREVIEWS - c.used) };
      } else {
        if (c.used >= FREE_PREVIEWS) return json(402, { error: "You've used your " + FREE_PREVIEWS + " free previews. Don't worry \u2013 we draw your whole book for you when you order.", code: "noprev", left: 0 });
        acct = { key: "acct/" + pv.cid + "/used", n: c.used + 1, store, left: Math.max(0, FREE_PREVIEWS - c.used - 1) };
      }
    }
  }

  const cap = await checkCap(event, KEY.slice(-12), !!(acct && acct.paid));
  if (cap === "visitor") return json(429, { error: "You've made lots of previews today \u2013 thank you! Please come back tomorrow to make more, or email hellokeepingitcrafty@gmail.com and we'll help.", code: "limit" });
  if (cap === "total") return json(429, { error: "Our drawing service is very busy today. Please try again tomorrow, or email hellokeepingitcrafty@gmail.com and we'll help.", code: "busy" });

  const payload = {
    contents: [{ role: "user", parts: [{ text: (ERAS[body.style] ? BASE_TT + ERAS[body.style] : (body.style === "colourbg" ? BASE.replace("Leave out photographic background clutter. ", "") : BASE) + (PROMPTS[body.style] || PROMPTS.colour)) +
      (body.fix ? " IMPORTANT: a previous attempt at this drawing had these mistakes, so take extra care to avoid them: " + String(body.fix).slice(0, 400) +
        " Check every person has the correct number of arms, hands and legs and that nothing has been added." : "") }, { inlineData: { mimeType: mime, data: b64 } }] }],
    generationConfig: (ERAS[body.style] || body.style === "colourbg") ? { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: "3:4" } } : { responseModalities: ["TEXT", "IMAGE"] },
    safetySettings: [
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_LOW_AND_ABOVE" },
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_LOW_AND_ABOVE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_LOW_AND_ABOVE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_LOW_AND_ABOVE" },
    ],
  };

  let resp, data;
  try {
    resp = await fetch(
      `${BASE_URL}/v1beta/models/${MODEL}:generateContent`,
      { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": KEY }, body: JSON.stringify(payload) }
    );
    data = await resp.json();
  } catch (e) {
    return json(502, { error: "Couldn't reach the colouring service. Please try again in a moment." });
  }

  if (!resp.ok) {
    const msg = (data && data.error && data.error.message) || "";
    let friendly = "The colouring service had a problem. Please try again.";
    if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) friendly = "The colouring service key isn't valid. (Check the Netlify setup.)";
    else if (/quota|RESOURCE_EXHAUSTED|billing|FAILED_PRECONDITION/i.test(msg)) friendly = "The colouring service is over its limit for now. Please try again later.";
    else if (/not found|NOT_FOUND/i.test(msg)) friendly = "The colouring service model name needs updating. (Check GEMINI_MODEL in Netlify.)";
    return json(502, { error: friendly, detail: msg });
  }

  const parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
  const imgPart = parts.find((p) => p.inlineData || p.inline_data);
  const inline = imgPart && (imgPart.inlineData || imgPart.inline_data);
  const fr = ((data.candidates || [])[0] || {}).finishReason || "";
  if ((!inline || !inline.data) && (/SAFETY|PROHIBITED|BLOCKLIST/i.test(fr) || (data.promptFeedback && data.promptFeedback.blockReason))) {
    return json(422, { error: "Sorry, we can't use this photo. Please choose a different photo where everyone is fully dressed and it's your own picture.", blocked: true, code: "google" });
  }
  if (!inline || !inline.data) {
    return json(502, { error: "The colouring service didn't return a drawing for that photo. Try a clearer photo with the subject filling more of the frame." });
  }
  const outMime = inline.mimeType || inline.mime_type || "image/png";
  // Only count the preview once a drawing has actually been made.
  if (acct) { try { await acct.store.set(acct.key, String(acct.n)); } catch (e) { console.log("Couldn't record preview:", e.message); } }
  return json(200, acct ? { image: `data:${outMime};base64,${inline.data}`, left: acct.left, book: acct.book || null } : { image: `data:${outMime};base64,${inline.data}` });
};
