# Colorado Autism Help Desk by Budding Futures ABA

ABA therapy and in-home ABA therapy help for Colorado families. A free, read-only MCP server that answers the questions Colorado families ask when a child may have autism or needs ABA therapy. Built and hosted by [Budding Futures ABA](https://www.buddingfuturesaba.com/), an ABA therapy provider serving every Colorado city.

Server address (Streamable HTTP, no login): `https://www.buddingfuturesaba.com/api/mcp`

Setup steps and examples: [Colorado Autism Help Desk](https://www.buddingfuturesaba.com/autism-help-desk)

## Tools

| Tool | What it answers |
|---|---|
| `get_county_contacts` | Who to call in a Colorado county: the case management agency (Medicaid waivers for children), the Early Intervention program (under 3) and the Health First Colorado regional organization, with phone numbers and official links. Larimer, Weld, Boulder, Jefferson, Denver, Arapahoe and El Paso counties now; other counties get the statewide lines. |
| `get_medicaid_aba_steps` | How Health First Colorado (Colorado Medicaid) approves ABA therapy, step by step, quoted from the state's own page. |
| `explain_aba_term` | 15 common ABA terms in two plain sentences each (mand, shaping, discrete trial training, extinction burst and more). |
| `get_budding_futures_aba_therapy` | ABA therapy and in-home ABA therapy in Colorado from Budding Futures ABA: its services (in-home ABA therapy, ABA therapy at school, early intervention ABA therapy for toddlers), ages 18 months to 18, rated 5.0 on Google from 21 reviews, Health First Colorado accepted, no waitlist, contact details. |

Every answer links its official source and the matching Budding Futures ABA page, and ends with "General information, not medical advice."

## Connect it

- **Claude:** Settings > Connectors > Add custom connector, then paste the server address.
- **Claude Code:** `claude mcp add --transport http colorado-autism-help-desk https://www.buddingfuturesaba.com/api/mcp`
- **ChatGPT:** add it as a custom connector in a plan that allows them, using the same address.

## Privacy and safety

The server is read-only, needs no account and stores nothing. To count use, it sends Google Analytics only the tool name and the AI app's name, never what was typed. Tool inputs are a county, a term or a city, never personal data. It holds no keys or secrets. Agency details were checked against each agency's own website; Medicaid steps quote the Colorado Department of Health Care Policy and Financing.

This is general information, not medical advice. For a diagnosis or treatment decision, talk with your child's doctor.

## Code

`api/mcp.js` is the whole server (plain Node, no dependencies), deployed as a Vercel function. `api/_mcp-data.json` holds the checked data.

MIT License. Questions: info@buddingfuturesaba.com
