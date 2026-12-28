// Fixed lists, copied as they are from Cust-Ven-C.html (v11).

export const SELLING_BRANCHES = ['MADHYA PRADESH - C0', 'CHHATTISGARH - C1', 'WEST BENGAL - E0', 'ASSAM - E1', 'JHARKHAND - E2', 'BIHAR - E3', 'ODISHA - E4', 'TRIPURA - E5', 'KOLKATA CORPORATE OFFICE - E6', 'RAJKOT FACTORY - F0', 'NCR - N0', 'EAST U.P. - N1', 'WEST U.P. - N2', 'PUNJAB - N3', 'HARYANA - N4', 'RAJASTHAN - N5', 'UTTARAKHAND - N6', 'HP-TRICITY - N7', 'JAMMU - N8', 'DELHI CORPORATE OFFICE - N9', 'CENTRAL U.P. - NA', 'NOIDA AND GREATER NOIDA - NB', 'SOUTH KARNATAKA - S0', 'TELANGANA - S1', 'ANDHRA PRADESH - S2', 'KERALA - S3', 'TAMIL NADU - S4', 'NORTH KARNATAKA - S5', 'MAHARASHTRA - W0', 'GUJARAT - W1', 'PUNE - W2', 'VIDARBHA - W3', 'INSTITUTIONAL - Z0'];

export const GST_STATES = ['ANDAMAN & NICOBAR ISLANDS -35', 'ANDHRA PRADESH (NEW) -37', 'ANDHRA PRADESH (OLD) -28', 'ARUNACHAL PRADESH -12', 'ASSAM -18', 'BIHAR -10', 'CHANDIGARH -04', 'CHHATTISGARH -22', 'DADRA & NAGAR HAVELI -26', 'DAMAN & DIU -25', 'DELHI -07', 'GOA -30', 'GUJARAT -24', 'HARYANA -06', 'HIMACHAL PRADESH -02', 'JAMMU & KASHMIR -01', 'JHARKHAND -20', 'KARNATAKA -29', 'KERALA -32', 'LAKSHADWEEP -31', 'MADHYA PRADESH -23', 'MAHARASHTRA -27', 'MANIPUR -14', 'MEGHALAYA -17', 'MIZORAM -15', 'NAGALAND -13', 'ORISSA -21', 'PUDUCHERRY -34', 'PUNJAB -03', 'RAJASTHAN -08', 'SIKKIM -11', 'TAMIL NADU -33', 'TELENGANA -36', 'TRIPURA -16', 'UTTAR PRADESH -09', 'UTTARAKHAND -05', 'WEST BENGAL -19'];

export const CUSTOMER_CATS = ['Dealer- (01311)', 'Distributor- (01311)', 'OEM- (01311)', 'Project- (01311)', 'Other- (01311)', 'Sub Dealer- (01311)'];

export const CONSTITUTIONS = ['Proprietorship', 'Partnership', 'Hindu Undivided Family (HUF)', 'Co-operative', 'LLP', 'Private Limited Company', 'Public Limited Company', 'Others'];

export const ENTERPRISE_TYPES = ['Manufacturing', 'Trading', 'Services'];

export const ZONES = ['NORTH', 'SOUTH', 'EAST', 'WEST', 'CENTRAL'];

export const MARKETS = {
  CENTRAL: ['BILASPUR', 'DURG', 'RAIPUR'],
  NORTH: ['AGRA', 'AJMER', 'ALIGARH', 'ALWAR', 'AMBALA', 'AMRITSAR', 'AYODHYA', 'AZAMGARH', 'BANDA', 'BAREILLY', 'CENTRAL PUNJAB', 'DEHRADUN', 'EAST DELHI', 'ETAWAH', 'FARIDABAD', 'FARRUKHABAD', 'GHAZIABAD', 'GORAKHPUR', 'GREATER NOIDA', 'GURGAON', 'HADOTI REGION', 'HARDOI', 'HARIDWAR', 'HISSAR', 'JAIPUR', 'JAMMU AND KASHMIR', 'JHANSI', 'KANPUR', 'KOTA', 'LUCKNOW', 'M. NAGAR', 'MARWAD REGION', 'MATHURA', 'MEERUT', 'MEVAD REGION', 'MIRZAPUR', 'MORADABAD', 'NOIDA', 'NORTH DELHI', 'NORTH PUNJAB', 'PANIPAT', 'PRAYAGRAJ', 'REWARI', 'ROHTAK', 'RUDRAPUR', 'SEKHAWATI', 'SOUTH DELHI', 'SRIGANGANAGAR', 'TRI CITY', 'VARANASI', 'WEST PUNJAB'],
  SOUTH: ['ADILABAD', 'BANGALORE CITY', 'BELGAUM', 'BELLARY', 'CENTRAL KERALA', 'CENTRAL TAMILNADU', 'CHENNAI', 'COASTAL ANDHRA', 'COIMBATORE', 'DAVANGERI', 'EAST TAMILANADU', 'GOA', 'GULBARGA', 'GUNTUR', 'HUBLI', 'HYDERABAD URBAN', 'KARIMANGAR', 'KARWAR', 'KHAMMAM', 'MADHURAI', 'NELLORE', 'NIZAMABAD', 'NORTH KERALA', 'NORTH TAMILNADU', 'NORTH WEST TAMILNADU', 'ONGOLE', 'RAYALASEEMA', 'SIDDIPET', 'SOUTH KERALA', 'SOUTH TAMILNADU', 'TIRUPATI', 'TRISSUR', 'VELLORE', 'VIJAYAWADA TWIN CITY', 'VISHAKHAPATNAM', 'WARANGAL'],
  EAST: ['AGARTALA', 'BEGUSARAI', 'BHAGALPUR', 'BHUBANESWAR', 'BOKARO', 'BONGAIGAON', 'DEOGHAR', 'DHANBAD', 'DUMKA', 'GAYA', 'GUWAHATI', 'HAZARIBAGH', 'HOWRAH & HOOGHLY', 'JAMSHEDPUR', 'JHARSUGDA', 'JORHAT', 'KOLKATA', 'LOWER ASSAM', 'MUZAFFARPUR ZONE 1', 'MUZAFFARPUR ZONE 2', 'MUZAFFARPUR ZONE 3', 'NORTH BENGAL', 'NORTH BIHAR', 'NORTH KOLKATA', 'PALAMU', 'PATNA', 'PURNEA', 'RANCHI CITY', 'ROURKELA', 'SAMBAPLUR', 'SANTHAL PARGANA', 'SASARAM', 'SHILLONG', 'SILCHAR', 'SOUTH BENGAL', 'SOUTH KOLKATA', 'TEZPUR', 'TRIPURA', 'UPPER ASSAM', 'WEST SINGHBHUM', 'WESTERN ORISSA'],
  WEST: ['AHMEDABAD', 'AKOLA', 'AMRAVATI', 'ANAND', 'AURANGABAD', 'BHARUCH', 'BHOPAL', 'CHANDRAPUR', 'CHINDWARA', 'DHULE', 'GWALIOR', 'HOSHANGABAD', 'INDORE', 'JABALPUR', 'JALNA', 'KATNI', 'KOLHAPUR', 'LALGHATI', 'MARATHWADA', 'MEHSANA', 'MUMBAI MMR', 'NAGPUR CITY', 'NAGPUR SOUTH & EAST', 'NANDED', 'NASIK', 'NAVI MUMBAI', 'NEW INDORE', 'NEW MARKET', 'OLD INDORE', 'PCMC', 'PUNE NORTH & WEST', 'PUNE SOUTH & EAST', 'RAJKOT CITY', 'RAJKOT SURROUNDING', 'SAGAR', 'SANGLI', 'SATARA', 'SATNA', 'SHIRDI', 'SOLAPUR', 'SOUTH MUMBAI', 'SURAT', 'THANA DISTRICT', 'UPCOUNTRY GWALIOR', 'VADODARA', 'VALSAD', 'VIDARBHA', 'VIDISHA', 'VINDYACHAL', 'YAVATMAL'],
};

// The status pill colour of each status, as in the HTML.
const PILL = {
  Draft: 'draft', New: 'new', Submitted: 'new',
  'ACC-L1 Approved': 'approved', 'MIS-L1 Approved': 'approved', 'VP Approved': 'approved', 'MIS-L2 Approved': 'approved', 'MIS-L3 Approved': 'approved',
  Complete: 'cert', Disapproved: 'dis',
  'Approved By LAO': 'approved', 'Disapproved By LAO': 'dis', 'Sent To HO': 'sent',
  'Approved By Management': 'approved', 'Disapproved By Management': 'dis', 'Certificate Issued': 'cert',
};
export function pillTone(status) {
  return PILL[status] || (/^Accounts L\d+ Approved$/.test(status || '') ? 'approved' : 'draft');
}

// Statuses that may still be deleted from the list.
export const DELETABLE = ['Draft', 'New', 'Disapproved'];

// Statuses that show the For Office Use block.
export const OFFICE_USE_STATUSES = ['Draft', 'New', 'Approved By LAO', 'Approved By Management', 'Disapproved By LAO', 'Disapproved By Management', 'Sent To HO', 'Certificate Issued'];

// ── Vendor Requisition (Ven-V.html) ─────────────────────────────
export const VENDOR_GROUPS = ['Capital Goods', 'Loan', 'Service Provider', 'Supplier', 'Transporter'];

export const VENDOR_CATS = ["Supplier-Raw Materials (Indigenous) (00511)", "Supplier-Raw Materials (Imported) (00512)", "Supplier-Chemical & Stores (Imported) (00513)", "Supplier-Chemicals & Stores (Indigenous) (00514)", "Supplier-Trading Goods (Indigenous) (00515)", "Supplier-Trading Goods (Imported) (00518)", "Supplier-Land (00501)", "Supplier-Capital Assets (00516)", "Supplier-Miscellaneous (00519)", "Service Provider-Commission (00535)", "Service Provider-Transporters (00536)", "Service Provider-Contractors (00537)", "Service Provider-Others (00539)", "Loans-Term Loan From Banks (Secured) (00117)", "Loans-Other Loans From Banks (Unsecured) (00211)", "Loans-Other Loans From Companies (Unsecured) (00212)", "Loans-Loans From Others (Unsecured) (00213)", "Trade Payable-Bill Discounted (00510)", "Trade Payable-Advances Against Booking Of Plots & Houses (00525)", "Adv from Customer-Advances From Agents And Customers (00522)", "Sec. Dep. & Lia.-Deposits From Agents And Customers (00521)"];

export const VENDOR_GST_CATEGORIES = ['Regular (Domestic Tarrif Area - DTA)', 'Import (Foreign Supplier)', 'India Customs', 'SEZ Unit or SEZ Developer - Bonded', 'SEZ Unit or SEZ Developer - Non Bonded', 'Deemed Imports', 'Composition Taxable Person'];

export const TDS_TYPES = ['Company', 'Other', 'Not Applicable'];

export const TDS_SECTIONS = ["None", "TD01-COM-TDS FOR MATS. PURCHASE-194Q@0.1%", "TD02-NON-COM-TDS FOR MATS. PURCHASE-194Q@0.1%", "TD03-NON-COM-TDS FOR PROF. SERVICE-194J@10%", "TD04-COM-TDS FOR PROF. SERVICE-194J@10%", "TD05-NON-COM-TDS FOR TECH. SERVICE-194J@2%", "TD06-COM-TDS FOR TECH. SERVICE-194J@2%", "TD07-NON-COM-TDS FOR COMMISSION OR BROKERAGE-194H@2%", "TD08-NON-COM-TDS FOR CONTRACTORS-194C@1%", "TD09-COM-TDS FOR CONTRACTORS-194C@2%", "TD10-COM-TDS FOR COMMISSION OR BROKERAGE-194H@2%", "TD11-COM-TDS FOR RENT ON LAND&BUILDING,F&F-194I@10%", "TD12-NON-COM-TDS FOR RENT ON LAND&BUILDING,F&F-194I@10%", "TD13-NON-COM-TDS FOR RENT ON P&M AND EQUIPMENT-194I@2%", "TD14-COM-TDS FOR RENT ON P&M AND EQUIPMENT-194I@2%", "TD15-NON-COM-TDS FOR INTEREST(OTHERS)-194A@10%", "TD16-COM-TDS FOR INTEREST(OTHERS)-194A@10%", "TD17-FIRM-TDS FOR CONTRACTORS-194C@2%", "TD18-NON-COM-TDS FOR GIFT-194R@10%", "TD19-COM-TDS FOR GIFT-194R@10%", "TD20-COM-TDS FOR MATS. PURCHASE-194Q@0.1%", "TD21-NON-COM-TDS FOR MATS. PURCHASE-194Q@0.1%"];

export const MSME_CATEGORIES = ['Micro Enterprise', 'Small Enterprise', 'Medium Enterprise', 'Others'];

// Statuses read better as the step that is waiting. The stored status stays the same.
// Customer: MIS -> VP -> Accounts -> EDP. Vendor: Accounts -> EDP.
const CUSTOMER_STATUS_TEXT = { Submitted: 'Pending MIS', 'MIS-L1 Approved': 'Pending VP', 'VP Approved': 'Pending Accounts', 'ACC-L1 Approved': 'Pending EDP' };
const VENDOR_STATUS_TEXT = { Submitted: 'Pending Accounts', 'ACC-L1 Approved': 'Pending EDP' };
export function statusText(status, partyType) {
  if (/^Accounts L\d+ Approved$/.test(status || '')) return 'Pending Accounts';
  const words = partyType === 'Vendor' ? VENDOR_STATUS_TEXT : CUSTOMER_STATUS_TEXT;
  return words[status] || status || 'Draft';
}

// The step name of an approval type, for the approval panel.
export const STEP_NAME = { 'C-MIS-L1': 'MIS', 'C-VP': 'VP', 'C-ACC-L1': 'Accounts', 'C-EDP-L1': 'EDP', 'V-ACC': 'Accounts', 'V-EDP': 'EDP' };
