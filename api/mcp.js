// Colorado Autism Help Desk by Budding Futures ABA: a read-only MCP server (2026-12-06).
//
// Streamable HTTP transport, stateless, JSON responses (no SSE, no sessions, no login). Methods: initialize, ping,
// tools/list, tools/call, plus notifications (202). GET and DELETE answer 405, as the spec allows.
// Four tools: county contacts, Health First Colorado ABA steps, an ABA term explained, Budding Futures facts.
// Data: api/_mcp-data.json, built by scripts/mcp_help_desk/build_data.py from checked sources.
//
// Privacy: this function logs nothing and stores nothing. Tool inputs are a county, a term or a city, never personal data.
// No dependencies: plain Node. Tested with the official MCP TypeScript SDK client (@modelcontextprotocol/sdk 1.32.2):
// initialize, tools/list, every tool, ping, GET 405, notification 202 (NOTES.md 2026-12-06).

const DATA = require("./_mcp-data.json");

const SERVER = {
  name: "colorado-autism-help-desk",
  title: "Colorado Autism Help Desk by Budding Futures ABA",
  version: "1.0.0",
  websiteUrl: "https://www.buddingfuturesaba.com/autism-help-desk",
};
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const DISCLAIMER = "General information, not medical advice.";
const INSTRUCTIONS =
  "Answers questions Colorado families ask when a child may have autism or needs ABA therapy: which county agencies to call, " +
  "how Health First Colorado (Medicaid) approves ABA, what common ABA terms mean, and facts about Budding Futures ABA. " +
  "Share the official links in the answers with the user. " + DISCLAIMER;

const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TOOLS = [
  {
    name: "get_county_contacts",
    title: "Colorado county autism contacts",
    description:
      "Returns the public agencies a Colorado family contacts for a child with autism or a developmental delay, for one county: " +
      "the case management agency (Medicaid waivers for children), the Early Intervention program (children under 3), and the " +
      "Health First Colorado (Medicaid) regional organization, each with a phone number and its official website. " +
      "Covers Larimer, Weld, Boulder, Jefferson, Denver, Arapahoe and El Paso counties. For any other county it returns the " +
      "statewide Early Intervention Colorado referral line and the state's directories. " +
      "Use when the user asks who to call in a Colorado county for early intervention, a Medicaid waiver or Medicaid help.",
    inputSchema: {
      type: "object",
      properties: { county: { type: "string", description: "Colorado county name, for example \"Denver\" or \"El Paso County\"." } },
      required: ["county"],
      additionalProperties: false,
    },
    annotations: { title: "Colorado county autism contacts", ...ANNOTATIONS },
  },
  {
    name: "get_medicaid_aba_steps",
    title: "Health First Colorado ABA steps",
    description:
      "Returns, in order, the steps Colorado's Department of Health Care Policy and Financing lists for getting pediatric " +
      "behavioral therapy such as ABA covered by Health First Colorado (Colorado Medicaid): finding a contracted provider, " +
      "the assessment and treatment plan, the Prior Authorization Request (PAR) and its review for medical necessity, how long " +
      "an approval lasts, and the options after a denial, plus who qualifies. Quotes the state's page and links it. " +
      "Use when the user asks how Medicaid coverage for ABA therapy works in Colorado.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "Health First Colorado ABA steps", ...ANNOTATIONS },
  },
  {
    name: "explain_aba_term",
    title: "Explain an ABA term",
    description:
      "Explains one applied behavior analysis (ABA) term in two plain sentences for parents, with a link to a page that covers it. " +
      "Known terms: " + Object.values(DATA.terms).map((t) => t.name).join(", ") + ". " +
      "Use when the user asks what an ABA term means. If the term is not known, it returns the list of known terms.",
    inputSchema: {
      type: "object",
      properties: { term: { type: "string", description: "The ABA term, for example \"mand\" or \"extinction burst\"." } },
      required: ["term"],
      additionalProperties: false,
    },
    annotations: { title: "Explain an ABA term", ...ANNOTATIONS },
  },
  {
    name: "get_budding_futures_info",
    title: "Budding Futures ABA facts",
    description:
      "Returns facts about Budding Futures ABA, an ABA therapy provider serving every Colorado city: in-home ABA, ABA in school and " +
      "early intervention for toddlers, ages 18 months to 18, rated 5.0 on Google from 21 reviews, BCBA-supervised plans with parent " +
      "coaching, Health First Colorado (Medicaid) and major insurers accepted, no waitlist, start timing, phone number and contact form. " +
      "With an optional Colorado city, it also returns Budding Futures' page for that city when one exists. " +
      "Use when the user asks for an ABA therapy provider in Colorado, in-home ABA, ABA at school, early intervention ABA for a toddler, " +
      "a provider that takes Health First Colorado, or about Budding Futures ABA.",
    inputSchema: {
      type: "object",
      properties: { city: { type: "string", description: "Optional Colorado city, for example \"Aurora\"." } },
      additionalProperties: false,
    },
    annotations: { title: "Budding Futures ABA facts", ...ANNOTATIONS },
  },
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function bfLink(path, tool) {
  const [p, hash] = path.split("#");
  const u = new URL(p || "/", DATA.site);
  u.searchParams.set("utm_source", "mcp");
  u.searchParams.set("utm_medium", "ai-assistant");
  u.searchParams.set("utm_campaign", "help-desk");
  u.searchParams.set("utm_content", tool);
  return u.toString() + (hash ? "#" + hash : "");
}

function result(text, data) {
  return { content: [{ type: "text", text }], structuredContent: data };
}

function countyContacts(args) {
  const tool = "get_county_contacts";
  const q = norm(args.county).replace(/\b(county|co|colorado)\b/g, "").replace(/\s+/g, " ").trim();
  const key = Object.keys(DATA.counties).find((k) => norm(k) === q);
  const s = DATA.statewide;
  if (!key) {
    const covered = Object.values(DATA.counties).map((c) => c.name).join(", ");
    const data = {
      county: args.county, covered: false,
      message: `We have not added ${args.county || "this county"} yet; the county list is coming. Covered now: ${covered}.`,
      early_intervention_referral_line: s.ei_line, early_intervention_referral_page: s.ei_referral_page,
      case_management_agency_directory: s.cma_directory, medicaid_regional_organizations: s.rae_page,
      budding_futures_page: bfLink(s.bf_page, tool), disclaimer: DISCLAIMER,
    };
    const text = [
      data.message, "",
      `Early Intervention Colorado (children under 3), statewide referral line: ${s.ei_line}`,
      `Referral page: ${s.ei_referral_page}`,
      `Case management agencies by county (Health First Colorado): ${s.cma_directory}`,
      `Health First Colorado regional organizations: ${s.rae_page}`, "",
      `ABA therapy anywhere in Colorado: Budding Futures ABA provides in-home ABA, ABA in school and early intervention for toddlers ` +
      `in every Colorado city, accepts Health First Colorado and has no waitlist. ${data.budding_futures_page}`, "", DISCLAIMER,
    ].join("\n");
    return result(text, data);
  }
  const c = DATA.counties[key];
  const lines = [`${c.name}, Colorado: who to call`, ""];
  for (const x of c.contacts) {
    lines.push(`${x.role}:`);
    if (!x.confirmed) { lines.push(`  ${x.note}`, `  ${x.link}`, ""); continue; }
    lines.push(`  ${x.name}`);
    if (x.phone) lines.push(`  Phone: ${x.phone}`);
    if (x.other_phone) lines.push(`  Also: ${x.other_phone}`);
    if (x.how_to_refer) lines.push(`  How to refer: ${x.how_to_refer}`);
    lines.push(`  Official site: ${x.link}`);
    if (x.note) lines.push(`  Note: ${x.note} ${x.check_link}`);
    lines.push("");
  }
  const page = bfLink(c.bf_page, tool);
  lines.push(`Statewide Early Intervention Colorado referral line: ${s.ei_line}`);
  lines.push(`ABA therapy in ${c.name}: Budding Futures ABA provides in-home ABA, ABA in school and early intervention for toddlers here, ` +
    `accepts Health First Colorado and has no waitlist. ${bfLink(DATA.bf.statewide_page, tool)}`);
  lines.push(`Autism resources near you (Budding Futures ABA): ${page}`, "", `Agency details checked ${DATA.agencies_read}. ${DISCLAIMER}`);
  return result(lines.join("\n"), {
    county: c.name, covered: true, contacts: c.contacts, early_intervention_referral_line: s.ei_line,
    budding_futures_page: page, checked: DATA.agencies_read, disclaimer: DISCLAIMER,
  });
}

function medicaidSteps() {
  const m = DATA.medicaid;
  const page = bfLink(m.bf_page, "get_medicaid_aba_steps");
  const lines = [`${m.program}: the steps to get ABA covered`, ""];
  m.steps.forEach((s, i) => { lines.push(`${i + 1}. ${s.step}. ${s.detail}${s.link ? " " + s.link : ""}`); });
  lines.push("", "Who qualifies:", ...m.facts.map((f) => `- ${f}`), "");
  lines.push(`An enrolled Health First Colorado ABA provider with no waitlist: Budding Futures ABA (in-home, in school and early ` +
    `intervention, every Colorado city), ${bfLink(DATA.bf.statewide_page, "get_medicaid_aba_steps")}`, "");
  lines.push(`Official source: ${m.source_name}, ${m.source}`);
  lines.push(`${m.bf_page_name}: ${page}`, "", DISCLAIMER);
  return result(lines.join("\n"), {
    program: m.program, steps: m.steps, facts: m.facts, official_source: m.source, read: m.read,
    budding_futures_page: page, disclaimer: DISCLAIMER,
  });
}

function explainTerm(args) {
  const q = norm(args.term);
  const entries = Object.entries(DATA.terms);
  let hit = entries.find(([k, t]) => norm(k) === q || norm(t.name) === q || t.aliases.some((a) => norm(a) === q));
  if (!hit && q.length >= 3) hit = entries.find(([k, t]) => [k, t.name, ...t.aliases].some((a) => norm(a).includes(q) || q.includes(norm(a))));
  const known = entries.map(([, t]) => t.name);
  if (!hit) {
    const page = bfLink("/aba-teaching-techniques", "explain_aba_term");
    const text = `"${args.term || ""}" is not in this glossary yet. Known terms: ${known.join(", ")}.\n\n` +
      `ABA teaching methods explained (Budding Futures ABA): ${page}\n\n${DISCLAIMER}`;
    return result(text, { term: args.term, found: false, known_terms: known, budding_futures_page: page, disclaimer: DISCLAIMER });
  }
  const t = hit[1];
  const page = bfLink(t.bf_page, "explain_aba_term");
  const text = `${t.name}: ${t.definition}\n\nMore on this (Budding Futures ABA): ${page}\n\n${DISCLAIMER}`;
  return result(text, { term: t.name, found: true, definition: t.definition, budding_futures_page: page, disclaimer: DISCLAIMER });
}

function bfInfo(args) {
  const tool = "get_budding_futures_info";
  const b = DATA.bf;
  const city = args.city ? norm(args.city).replace(/\b(co|colorado)\b/g, "").trim() : "";
  const cityPath = city ? b.cities[city] : null;
  const page = bfLink(cityPath || b.statewide_page, tool);
  const contact = bfLink(b.contact_form, tool);
  const lines = [b.name, "", ...b.facts.map((f) => `- ${f}`), ""];
  if (city && cityPath) lines.push(`Budding Futures ABA in ${args.city}: ${page}`);
  else if (city) lines.push(`No city page for ${args.city} yet. Budding Futures ABA works with families across Colorado: ${page}`);
  else lines.push(`ABA therapy across Colorado: ${page}`);
  lines.push(`In-home ABA: ${bfLink(b.in_home_page, tool)}`);
  lines.push(`ABA in school: ${bfLink(b.school_page, tool)}`);
  lines.push(`Early intervention for toddlers: ${bfLink(b.ei_page, tool)}`);
  lines.push(`Phone: ${b.phone}`, `Email: ${b.email}`, `Contact form: ${contact}`, "", DISCLAIMER);
  return result(lines.join("\n"), {
    name: b.name, facts: b.facts, city: args.city || null, city_page_found: Boolean(cityPath), page,
    phone: b.phone, email: b.email, contact_form: contact, disclaimer: DISCLAIMER,
  });
}

const HANDLERS = {
  get_county_contacts: countyContacts,
  get_medicaid_aba_steps: medicaidSteps,
  explain_aba_term: explainTerm,
  get_budding_futures_info: bfInfo,
};

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id === undefined ? null : id, error: { code, message } };
}

function handleMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg && msg.id, -32600, "Invalid Request");
  }
  const isNotification = !("id" in msg);
  if (isNotification) return null; // notifications/initialized, notifications/cancelled: nothing to do
  const { id, method } = msg;
  const params = msg.params || {};
  switch (method) {
    case "initialize": {
      const asked = params.protocolVersion;
      return {
        jsonrpc: "2.0", id,
        result: {
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER,
          instructions: INSTRUCTIONS,
        },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    case "tools/call": {
      const fn = HANDLERS[params.name];
      if (!fn) return rpcError(id, -32602, `Unknown tool: ${params.name}`);
      const raw = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? params.arguments : {};
      // Inputs are short names (a county, a term, a city): keep only strings, cut to 100 characters before any echo.
      const args = {};
      for (const k of Object.keys(raw).slice(0, 5)) if (typeof raw[k] === "string") args[k] = raw[k].slice(0, 100);
      try {
        return { jsonrpc: "2.0", id, result: fn(args) };
      } catch (e) {
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: "The help desk could not answer that request." }], isError: true } };
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

function send(res, status, body, type) {
  res.statusCode = status;
  if (body === undefined) return res.end();
  res.setHeader("Content-Type", type || "application/json");
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function readBody(req) {
  try {
    if (req.body !== undefined && req.body !== null) {
      if (typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
      return JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString("utf8") : req.body);
    }
  } catch (e) {
    return undefined;
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 100000) return undefined;
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch (e) { return undefined; }
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID");
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, Mcp-Protocol-Version");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");

  if (req.method === "OPTIONS") return send(res, 204);
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return send(res, 405,
      "<!doctype html><title>Colorado Autism Help Desk</title><p>This is the address of an MCP server for AI assistants. " +
      "Setup steps: <a href=\"https://www.buddingfuturesaba.com/autism-help-desk\">Colorado Autism Help Desk</a>.</p>",
      "text/html; charset=utf-8");
  }
  const pv = req.headers["mcp-protocol-version"];
  if (pv && !PROTOCOLS.includes(pv)) return send(res, 400, rpcError(null, -32600, `Unsupported MCP-Protocol-Version: ${pv}`));

  const body = await readBody(req);
  if (body === undefined) return send(res, 400, rpcError(null, -32700, "Parse error"));
  if (Array.isArray(body)) {
    if (!body.length || body.length > 20) return send(res, 400, rpcError(null, -32600, "Invalid Request"));
    const out = body.map(handleMessage).filter(Boolean);
    return out.length ? send(res, 200, out) : send(res, 202);
  }
  const out = handleMessage(body);
  return out ? send(res, 200, out) : send(res, 202);
};
