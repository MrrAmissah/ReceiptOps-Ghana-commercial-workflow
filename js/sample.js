// Fictional sample business so a first-time visitor sees a working month.
// Dates are placed inside the current month, so the dashboard is never empty.
// Every name, shop and phone number here is invented.

function dateInMonth(today, day) {
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(day, lastDay, Math.max(1, today.getDate()));
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const d = String(safeDay).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function sampleState(today = new Date()) {
  const year = today.getFullYear();
  const d = (day) => dateInMonth(today, day);
  let n = 0;
  const num = () => `RCP-${year}-${String(++n).padStart(4, "0")}`;

  const receipts = [
    {
      id: "sample-r1", number: num(), date: d(2), customer: "Efua Mensah", phone: "0241234567",
      method: "mtn", discountPesewas: 0, taxRatePercent: 0,
      items: [
        { description: "Cotton bedsheet set, double", qty: 2, unitPesewas: 18500 },
        { description: "Pillow pair", qty: 1, unitPesewas: 9000 },
      ],
    },
    {
      id: "sample-r2", number: num(), date: d(3), customer: "Kwame Asante", phone: "0207654321",
      method: "cash", discountPesewas: 1000, taxRatePercent: 0,
      items: [{ description: "LED table lamp", qty: 1, unitPesewas: 24000 }],
    },
    {
      id: "sample-r3", number: num(), date: d(4), customer: "Ama Serwaa", phone: "0552349876",
      method: "telecel", discountPesewas: 0, taxRatePercent: 0,
      items: [
        { description: "Storage baskets, set of 3", qty: 2, unitPesewas: 13500 },
        { description: "Scented candle", qty: 3, unitPesewas: 4500 },
      ],
    },
    {
      id: "sample-r4", number: num(), date: d(6), customer: "Yaw Boateng", phone: "0273456789",
      method: "mtn", discountPesewas: 0, taxRatePercent: 0,
      items: [{ description: "Standing fan, 16 inch", qty: 1, unitPesewas: 68500 }],
    },
    {
      id: "sample-r5", number: num(), date: d(7), customer: "Akosua Frimpong", phone: "0249871234",
      method: "bank", discountPesewas: 2500, taxRatePercent: 0,
      items: [
        { description: "Dining chairs", qty: 4, unitPesewas: 32000 },
        { description: "Delivery within Accra", qty: 1, unitPesewas: 8000 },
      ],
    },
    {
      id: "sample-r6", number: num(), date: d(9), customer: "Kojo Annan", phone: "0501237890",
      method: "cash", discountPesewas: 0, taxRatePercent: 0,
      items: [{ description: "Wall clock, oak finish", qty: 1, unitPesewas: 15000 }],
    },
    {
      id: "sample-r7", number: num(), date: d(10), customer: "Esi Owusu", phone: "0234567812",
      method: "mtn", discountPesewas: 0, taxRatePercent: 0,
      items: [
        { description: "Throw blanket, woven", qty: 2, unitPesewas: 11000 },
        { description: "Cushion covers", qty: 4, unitPesewas: 3500 },
      ],
    },
    {
      id: "sample-r8", number: num(), date: d(11), customer: "Fiifi Grant", phone: "0267890123",
      method: "at", discountPesewas: 0, taxRatePercent: 0,
      items: [{ description: "Desk organiser tray", qty: 1, unitPesewas: 9500 }],
    },
    {
      id: "sample-r9", number: num(), date: d(12), customer: "Nana Aba Cole", phone: "0245556677",
      method: "mtn", discountPesewas: 1500, taxRatePercent: 0,
      items: [
        { description: "Ceramic dinner set, 16 piece", qty: 1, unitPesewas: 54000 },
        { description: "Glass tumblers, set of 6", qty: 2, unitPesewas: 7500 },
      ],
    },
    {
      id: "sample-r10", number: num(), date: d(14), customer: "Paa Kwesi Doe", phone: "0201112233",
      method: "telecel", discountPesewas: 0, taxRatePercent: 0,
      items: [{ description: "Bookshelf, three tier", qty: 1, unitPesewas: 89000 }],
    },
    {
      id: "sample-r11", number: num(), date: d(15), customer: "Maame Efua Blankson", phone: "0559998877",
      method: "cash", discountPesewas: 0, taxRatePercent: 0,
      items: [
        { description: "Kitchen towels, pack of 6", qty: 3, unitPesewas: 6000 },
        { description: "Apron, cotton", qty: 2, unitPesewas: 5500 },
      ],
    },
    {
      id: "sample-r12", number: num(), date: d(16), customer: "Selorm Agbeko", phone: "0243334455",
      method: "mtn", discountPesewas: 0, taxRatePercent: 0,
      items: [{ description: "Study desk with drawer", qty: 1, unitPesewas: 125000 }],
    },
    {
      id: "sample-r13", number: num(), date: d(17), customer: "Araba Lawson", phone: "0276667788",
      method: "bank", discountPesewas: 0, taxRatePercent: 0,
      items: [
        { description: "Armchair reupholstery fabric", qty: 6, unitPesewas: 8500 },
        { description: "Foam cushion insert", qty: 2, unitPesewas: 12000 },
      ],
    },
    {
      id: "sample-r14", number: num(), date: d(18), customer: "Kofi Darko", phone: "0208889900",
      method: "mtn", discountPesewas: 0, taxRatePercent: 0,
      items: [{ description: "Ceramic planters, pair", qty: 2, unitPesewas: 7000 }],
    },
  ];

  // Payments: most matched, a few waiting, one part payment, one overpayment,
  // and one statement line with no receipt yet. That is the honest shape of
  // a real month, and it shows what reconciliation is for.
  const payments = [
    { id: "sample-p1", receiptId: "sample-r1", date: d(2), method: "mtn", amountPesewas: 46000, reference: "MP-0102-0931-A1", reconciled: true },
    { id: "sample-p2", receiptId: "sample-r2", date: d(3), method: "cash", amountPesewas: 23000, reference: "", reconciled: true },
    { id: "sample-p3", receiptId: "sample-r3", date: d(4), method: "telecel", amountPesewas: 40500, reference: "TC-884120", reconciled: true },
    { id: "sample-p4", receiptId: "sample-r4", date: d(6), method: "mtn", amountPesewas: 68500, reference: "MP-0106-1412-B7", reconciled: false },
    { id: "sample-p5", receiptId: "sample-r5", date: d(7), method: "bank", amountPesewas: 133500, reference: "TRF-7719", reconciled: true },
    { id: "sample-p6", receiptId: "sample-r6", date: d(9), method: "cash", amountPesewas: 15000, reference: "", reconciled: true },
    { id: "sample-p7", receiptId: "sample-r7", date: d(10), method: "mtn", amountPesewas: 36000, reference: "MP-0110-1105-C3", reconciled: false },
    { id: "sample-p8", receiptId: "sample-r8", date: d(11), method: "at", amountPesewas: 9500, reference: "AT-552310", reconciled: false },
    { id: "sample-p9", receiptId: "sample-r9", date: d(12), method: "mtn", amountPesewas: 67500, reference: "MP-0112-1608-D9", reconciled: true },
    { id: "sample-p10", receiptId: "sample-r10", date: d(14), method: "telecel", amountPesewas: 50000, reference: "TC-885002", reconciled: false },
    { id: "sample-p11", receiptId: "sample-r11", date: d(15), method: "cash", amountPesewas: 29000, reference: "", reconciled: true },
    { id: "sample-p12", receiptId: "sample-r12", date: d(16), method: "mtn", amountPesewas: 125000, reference: "MP-0116-0920-E2", reconciled: false },
    { id: "sample-p13", receiptId: "sample-r13", date: d(17), method: "bank", amountPesewas: 76000, reference: "TRF-7901", reconciled: false },
    { id: "sample-p14", receiptId: null, date: d(17), method: "mtn", amountPesewas: 12000, reference: "MP-0117-1833-F4", reconciled: false },
    // sample-r14 is still unpaid, so it shows in outstanding balances.
  ];

  const expenses = [
    { id: "sample-e1", date: d(1), category: "Rent", vendor: "Shop landlord", amountPesewas: 180000, method: "bank", reference: "TRF-RENT", note: "Monthly shop rent" },
    { id: "sample-e2", date: d(3), category: "Stock", vendor: "Makola wholesaler (sample)", amountPesewas: 150000, method: "bank", reference: "INV-331", note: "Bedsheets and towels restock" },
    { id: "sample-e3", date: d(5), category: "Transport", vendor: "Delivery rider", amountPesewas: 18000, method: "mtn", reference: "MP-0105-1010-G1", note: "Customer deliveries, week 1" },
    { id: "sample-e4", date: d(8), category: "Utilities", vendor: "Electricity prepaid", amountPesewas: 35000, method: "mtn", reference: "ECG-99120", note: "Shop meter top up" },
    { id: "sample-e5", date: d(9), category: "Marketing", vendor: "Instagram advert", amountPesewas: 25000, method: "bank", reference: "ADS-5521", note: "New arrivals post" },
    { id: "sample-e6", date: d(12), category: "Stock", vendor: "Kantamanto supplier (sample)", amountPesewas: 110000, method: "cash", reference: "", note: "Ceramics and glassware" },
    { id: "sample-e7", date: d(15), category: "Staff", vendor: "Shop assistant", amountPesewas: 70000, method: "mtn", reference: "MP-0115-1700-H8", note: "Half month pay" },
    { id: "sample-e8", date: d(16), category: "Fees and charges", vendor: "MoMo cash out fee", amountPesewas: 4200, method: "mtn", reference: "", note: "" },
  ];

  return {
    version: 1,
    sample: true,
    business: {
      name: "Adom Home Goods",
      phone: "024 000 0000",
      location: "Osu, Accra (sample)",
      taxRatePercent: 0,
    },
    receipts,
    expenses,
    payments,
  };
}
