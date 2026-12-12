/** What Stub Plus adds. Shown on the sign-up plan step, the upgrade page and in Settings. */
export const PLUS_FEATURES = [
  { title: "AI receipt scanning", body: "Snap a receipt and AI reads the store, total and every item. Free gets 3 AI scans a month, then the basic on-phone scanner." },
  { title: "AI statement reading", body: "AI reads any bank or card PDF, even messy ones, and sorts every purchase." },
  { title: "Budgets", body: "Set a monthly budget for each category and see when you're close or over." },
  { title: "Export to a spreadsheet", body: "Download any month as a CSV file for Excel or Google Sheets." },
  { title: "Help chat", body: "Ask Stub's assistant how to do anything, any time." },
] as const;

export const FREE_FEATURES = [
  "Unlimited expenses and cards",
  "Import CSV, Excel and PDF statements",
  "Receipt scanning, with 3 AI scans a month",
  "Monthly insights and email report",
] as const;
