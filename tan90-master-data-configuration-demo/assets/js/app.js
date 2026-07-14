/*
 * Tan90 Master Data & Configuration Control Center
 * Standalone HTML/CSS/JavaScript demo.
 * Data persists in browser localStorage. Server-only actions are simulated or
 * exposed as API-ready contracts in the implementation documentation.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'tan90_master_data_db_v1';
  const SESSION_KEY = 'tan90_session';
  const UI_KEY = 'tan90_master_data_ui_v1';
  const APP_VERSION = '1.0.0';

  const deepClone = value => JSON.parse(JSON.stringify(value));
  const byId = id => document.getElementById(id);
  const qs = (selector, root = document) => root.querySelector(selector);
  const qsa = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const slugify = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const titleCase = value => String(value || '').replace(/[-_]/g, ' ').replace(/\b\w/g, char => char.toUpperCase());
  const escapeHtml = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
  const nowIso = () => new Date().toISOString();
  const formatDateTime = value => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };
  const formatNumber = value => new Intl.NumberFormat('en-IN').format(Number(value || 0));

  function uid(prefix = 'REC') {
    return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  }

  function loadDb() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      const initial = deepClone(window.TAN90_SEED || {});
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    try {
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object' ? parsed : deepClone(window.TAN90_SEED || {});
    } catch (error) {
      console.error('Unable to load Tan90 local demo database.', error);
      return deepClone(window.TAN90_SEED || {});
    }
  }

  function saveDb() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
  }

  function loadSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function defaultSession() {
    return {
      role: 'super_admin',
      name: 'Super Admin',
      email: 'admin@tan90.demo',
      loginAt: nowIso()
    };
  }

  function loadUi() {
    try {
      return Object.assign({ sidebarOpen: false, compact: false, theme: 'dark', pageSize: 10 }, JSON.parse(localStorage.getItem(UI_KEY) || '{}'));
    } catch (_) {
      return { sidebarOpen: false, compact: false, theme: 'dark', pageSize: 10 };
    }
  }

  function saveUi() {
    localStorage.setItem(UI_KEY, JSON.stringify(state.ui));
  }

  const state = {
    db: loadDb(),
    session: loadSession() || defaultSession(),
    ui: loadUi(),
    route: 'dashboard',
    routeId: null,
    search: '',
    statusFilter: 'all',
    approvalFilter: 'all',
    sortKey: '',
    sortDir: 'asc',
    page: 1,
    selectedRows: new Set(),
    modal: null,
    commandOpen: false,
    settingsTab: 'general'
  };

  const ROLE_PERMISSIONS = {
    super_admin: { view: true, create: true, edit: true, archive: true, approve: true, export: true, settings: true },
    master_data_manager: { view: true, create: true, edit: true, archive: false, approve: true, export: true, settings: false },
    plant_user: { view: true, create: false, edit: false, archive: false, approve: false, export: true, settings: false },
    auditor: { view: true, create: false, edit: false, archive: false, approve: false, export: true, settings: false }
  };

  function can(permission) {
    return Boolean((ROLE_PERMISSIONS[state.session.role] || ROLE_PERMISSIONS.auditor)[permission]);
  }

  const NAV_GROUPS = [
    {
      title: 'Overview',
      items: [
        ['dashboard', 'DB', 'Command Center'],
        ['approval-queue', 'AQ', 'Approval Queue', () => pendingApprovalCount()]
      ]
    },
    {
      title: 'Organization',
      items: [
        ['legal-entities', 'LE', 'Legal Entities'],
        ['business-units', 'BU', 'Business Units'],
        ['plants', 'PL', 'Plants & Units'],
        ['locations', 'LG', 'Locations & GST'],
        ['warehouses', 'WH', 'Warehouses'],
        ['storage-layouts', 'BN', 'Zones / Racks / Bins']
      ]
    },
    {
      title: 'Products & Quality',
      items: [
        ['item-categories', 'IC', 'Item Categories'],
        ['items', 'SK', 'Item / SKU Master'],
        ['uoms', 'UM', 'Units of Measure'],
        ['hsn-taxes', 'TX', 'HSN & Tax Rules'],
        ['temperature-classes', 'TP', 'Temperature Classes'],
        ['quality-parameters', 'QC', 'Quality Parameters']
      ]
    },
    {
      title: 'Business Partners',
      items: [
        ['vendors', 'VN', 'Vendor Master'],
        ['vendor-contacts', 'VC', 'Vendor Contacts'],
        ['customers', 'CU', 'Customer Master'],
        ['transporters', 'TR', 'Transporters']
      ]
    },
    {
      title: 'Assets & Control',
      items: [
        ['machines', 'MC', 'Machines & Equipment'],
        ['approval-workflows', 'WF', 'Approval Workflows'],
        ['change-requests', 'CR', 'Change Requests'],
        ['data-quality', 'DQ', 'Data Quality Center', () => openDataIssueCount()]
      ]
    },
    {
      title: 'Access & Configuration',
      items: [
        ['users', 'US', 'Users'],
        ['roles', 'RL', 'Roles'],
        ['permission-matrix', 'PM', 'Permission Matrix'],
        ['number-series', 'NS', 'Number Series'],
        ['sla-policies', 'SL', 'SLA & Escalation'],
        ['document-rules', 'DR', 'Document Rules'],
        ['notification-templates', 'NT', 'Notification Templates'],
        ['api-connections', 'AP', 'API Connections']
      ]
    },
    {
      title: 'Data Administration',
      items: [
        ['data-imports', 'IM', 'Import / Export'],
        ['audit-logs', 'AU', 'Audit Trail'],
        ['settings', 'ST', 'System Settings']
      ]
    }
  ];

  const registry = {
    'legal-entities': {
      key: 'legalEntities', title: 'Legal Entities', singular: 'Legal Entity', eyebrow: 'Organization Master', description: 'Maintain company-level legal, tax, currency and statutory information.', icon: 'LE', primary: 'name', code: 'code', columns: ['code', 'name', 'gstin', 'state', 'baseCurrency', 'approvalStatus', 'status'],
      fields: [
        ['code', 'Entity Code', 'text', true], ['name', 'Legal Entity Name', 'text', true], ['cin', 'CIN / Registration No.', 'text'], ['pan', 'PAN', 'text'], ['gstin', 'Primary GSTIN', 'text'], ['country', 'Country', 'text'], ['state', 'Registered State', 'text'], ['baseCurrency', 'Base Currency', 'select', true, ['INR','USD','EUR']], ['timezone', 'Timezone', 'select', true, ['Asia/Kolkata','UTC']], ['fiscalYear', 'Fiscal Year', 'select', true, ['April-March','January-December']], ['approvalStatus', 'Approval Status', 'select', true, ['draft','review','approved']]
      ]
    },
    'business-units': {
      key: 'businessUnits', title: 'Business Units', singular: 'Business Unit', eyebrow: 'Organization Master', description: 'Define operating divisions, cost centers and accountable business owners.', icon: 'BU', primary: 'name', code: 'code', columns: ['code','name','legalEntity','head','costCenter','approvalStatus','status'],
      fields: [['code','BU Code','text',true],['name','Business Unit Name','text',true],['legalEntity','Legal Entity','select',true,()=>optionsFrom('legalEntities','name')],['head','Business Head','text'],['costCenter','Cost Center','text'],['description','Description','textarea'],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'plants': {
      key: 'plants', title: 'Plants & Manufacturing Units', singular: 'Plant / Unit', eyebrow: 'Organization Master', description: 'Configure manufacturing units, warehouses, plant capacity and shift models.', icon: 'PL', primary: 'name', code: 'code', columns: ['code','name','businessUnit','location','plantType','manager','approvalStatus','status'],
      fields: [['code','Plant Code','text',true],['name','Plant / Unit Name','text',true],['businessUnit','Business Unit','select',true,()=>optionsFrom('businessUnits','name')],['location','Location','select',true,()=>optionsFrom('locations','name')],['plantType','Plant Type','select',true,['Manufacturing Unit','Warehouse','R&D Center','Office']],['manager','Plant Manager','text'],['phone','Contact Phone','tel'],['capacity','Installed Capacity','text'],['shiftModel','Shift Model','select',false,['General','2 Shift','3 Shift','24x7']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'locations': {
      key: 'locations', title: 'Locations & GST Registrations', singular: 'Location', eyebrow: 'Organization Master', description: 'Maintain business locations, addresses, GST registrations and GPS coordinates.', icon: 'LG', primary: 'name', code: 'code', columns: ['code','name','type','state','city','gstin','gstStatus','approvalStatus'],
      fields: [['code','Location Code','text',true],['name','Location Name','text',true],['type','Location Type','select',true,['Manufacturing','Warehouse','Office','Vendor Site']],['state','State','text',true],['city','City','text',true],['pincode','PIN Code','text'],['gstin','GSTIN','text'],['address','Full Address','textarea'],['latitude','Latitude','number'],['longitude','Longitude','number'],['gstStatus','GST Verification','select',true,['pending','verified','failed']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'warehouses': {
      key: 'warehouses', title: 'Warehouse Master', singular: 'Warehouse', eyebrow: 'Warehouse Configuration', description: 'Define warehouse purpose, capacity, temperature zone and bin controls.', icon: 'WH', primary: 'name', code: 'code', columns: ['code','name','plant','location','warehouseType','capacity','binTracking','approvalStatus'],
      fields: [['code','Warehouse Code','text',true],['name','Warehouse Name','text',true],['plant','Plant / Unit','select',true,()=>optionsFrom('plants','name')],['location','Location','select',true,()=>optionsFrom('locations','name')],['warehouseType','Warehouse Type','select',true,['Raw Material','Finished Goods','Central Distribution','QC Hold','Rejected','In Transit']],['manager','Warehouse Manager','text'],['capacity','Capacity','text'],['temperatureZone','Temperature Zone','select',false,()=>optionsFrom('temperatureClasses','name')],['binTracking','Bin Tracking','select',true,['enabled','disabled']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'storage-layouts': {
      key: 'storageLayouts', title: 'Zones, Racks, Shelves & Bins', singular: 'Storage Bin', eyebrow: 'Warehouse Configuration', description: 'Create the physical warehouse hierarchy and storage restrictions.', icon: 'BN', primary: 'name', code: 'code', columns: ['code','name','warehouse','zone','rack','bin','occupancy','approvalStatus'],
      fields: [['code','Bin Code','text',true],['name','Storage Name','text',true],['warehouse','Warehouse','select',true,()=>optionsFrom('warehouses','code')],['zone','Zone','select',true,['Raw Material Zone','Chemical Safe Zone','Packaging Zone','QC Hold Zone','Defective Zone','Rejected Zone','Finished Goods Zone']],['rack','Rack','text'],['shelf','Shelf','text'],['bin','Bin','text'],['capacity','Capacity','text'],['occupancy','Current Occupancy','text'],['allowedMaterial','Allowed Material','text'],['temperature','Temperature Rule','text'],['hazardClass','Hazard Class','select',false,['None','Controlled','Segregated','Isolated']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'item-categories': {
      key: 'itemCategories', title: 'Item Categories', singular: 'Item Category', eyebrow: 'Product Master', description: 'Control product hierarchy, valuation, QC and tracking defaults.', icon: 'IC', primary: 'name', code: 'code', columns: ['code','name','parent','valuationMethod','qcRequired','batchTracking','approvalStatus'],
      fields: [['code','Category Code','text',true],['name','Category Name','text',true],['parent','Parent Category','text'],['valuationMethod','Valuation Method','select',true,['FIFO','Weighted Average','Standard Cost']],['qcRequired','QC Required','select',true,['Yes','No']],['batchTracking','Batch Tracking','select',true,['Yes','No','Optional']],['shelfLife','Shelf Life Policy','text'],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'items': {
      key: 'items', title: 'Item / SKU Master', singular: 'Item / SKU', eyebrow: 'Product Master', description: 'Authoritative item catalog for chemicals, packaging, panels and finished goods.', icon: 'SK', primary: 'name', code: 'sku', columns: ['sku','name','category','uom','hsn','maskingCode','qcRequired','approvalStatus'],
      fields: [['sku','SKU','text',true],['code','Internal Code','text',true],['name','Item Name','text',true],['category','Category','select',true,()=>optionsFrom('itemCategories','name')],['uom','Base UOM','select',true,()=>optionsFrom('uoms','code')],['hsn','HSN Code','select',true,()=>optionsFrom('hsnTaxes','hsn')],['maskingCode','Masking Code','text'],['qcRequired','QC Required','select',true,['Yes','No']],['batchTracking','Batch Tracking','select',true,['Yes','No','Optional']],['temperature','Temperature Class','select',false,()=>optionsFrom('temperatureClasses','name')],['storage','Storage Condition','text'],['reorderLevel','Reorder Level','text'],['standardCost','Standard Cost','text'],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'uoms': {
      key: 'uoms', title: 'Units of Measure', singular: 'UOM', eyebrow: 'Product Master', description: 'Maintain base units, conversion factors and decimal precision.', icon: 'UM', primary: 'name', code: 'code', columns: ['code','name','type','baseUom','conversionFactor','decimalPlaces','approvalStatus'],
      fields: [['code','UOM Code','text',true],['name','UOM Name','text',true],['type','Measurement Type','select',true,['Weight','Count','Volume','Length','Area','Time']],['baseUom','Base UOM','text',true],['conversionFactor','Conversion Factor','number',true],['decimalPlaces','Decimal Places','number',true],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'hsn-taxes': {
      key: 'hsnTaxes', title: 'HSN & Tax Rules', singular: 'HSN Tax Rule', eyebrow: 'Tax Configuration', description: 'Map HSN classifications, GST rates and input-credit policy.', icon: 'TX', primary: 'description', code: 'hsn', columns: ['hsn','description','gstRate','cess','inputCredit','effectiveFrom','approvalStatus'],
      fields: [['hsn','HSN Code','text',true],['description','Description','text',true],['gstRate','GST Rate','select',true,['0%','5%','12%','18%','28%']],['cess','Cess','text'],['inputCredit','Input Credit','select',true,['Allowed','Blocked','Conditional']],['effectiveFrom','Effective From','date',true],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'temperature-classes': {
      key: 'temperatureClasses', title: 'Temperature & Storage Classes', singular: 'Temperature Class', eyebrow: 'Cold-Chain Configuration', description: 'Control storage temperature, excursion and monitoring policy.', icon: 'TP', primary: 'name', code: 'code', columns: ['code','name','minTemp','maxTemp','excursion','monitoring','alarmRequired','approvalStatus'],
      fields: [['code','Class Code','text',true],['name','Class Name','text',true],['minTemp','Minimum Temperature','text',true],['maxTemp','Maximum Temperature','text',true],['excursion','Allowed Excursion','text'],['monitoring','Monitoring Frequency','select',true,['Continuous','Hourly','Per Shift','Daily']],['alarmRequired','Alarm Required','select',true,['Yes','No']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'quality-parameters': {
      key: 'qualityParameters', title: 'Quality Parameters', singular: 'Quality Parameter', eyebrow: 'Quality Configuration', description: 'Define measurable acceptance criteria used by QC during inward and production.', icon: 'QC', primary: 'name', code: 'code', columns: ['code','name','category','dataType','unit','sampling','criticality','approvalStatus'],
      fields: [['code','Parameter Code','text',true],['name','Parameter Name','text',true],['category','Applicable Category','select',true,()=>optionsFrom('itemCategories','name')],['dataType','Data Type','select',true,['Decimal','Integer','Pass/Fail','Text','Option List']],['unit','Unit','text'],['minValue','Minimum Value','text'],['maxValue','Maximum Value','text'],['sampling','Sampling Plan','text'],['criticality','Criticality','select',true,['Critical','Major','Minor']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'vendors': {
      key: 'vendors', title: 'Vendor Master', singular: 'Vendor', eyebrow: 'Business Partner Master', description: 'Onboard, verify and manage vendors, portal access and commercial terms.', icon: 'VN', primary: 'name', code: 'code', columns: ['code','name','gstin','gstStatus','category','state','paymentTerms','approvalStatus'],
      fields: [['code','Vendor Code','text',true],['name','Vendor Name','text',true],['gstin','GSTIN','text',true],['gstStatus','GST Status','select',true,['pending','verified','failed']],['category','Material Category','text'],['state','State','text'],['city','City','text'],['contact','Primary Contact','text'],['phone','Phone','tel'],['email','Email','email'],['paymentTerms','Payment Terms','select',false,['Advance','15 Days','30 Days','45 Days','60 Days']],['rating','Vendor Rating','number'],['portalEnabled','Portal Enabled','select',true,['Yes','No']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'vendor-contacts': {
      key: 'vendorContacts', title: 'Vendor Contacts', singular: 'Vendor Contact', eyebrow: 'Business Partner Master', description: 'Maintain vendor contacts and notification responsibilities.', icon: 'VC', primary: 'name', code: 'email', columns: ['vendor','name','designation','email','phone','primary','notificationRole','approvalStatus'],
      fields: [['vendor','Vendor','select',true,()=>optionsFrom('vendors','name')],['name','Contact Name','text',true],['designation','Designation','text'],['email','Email','email',true],['phone','Phone','tel'],['primary','Primary Contact','select',true,['Yes','No']],['notificationRole','Notifications','text'],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'customers': {
      key: 'customers', title: 'Customer Master', singular: 'Customer', eyebrow: 'Business Partner Master', description: 'Maintain customer identity, GST, segment and credit controls.', icon: 'CU', primary: 'name', code: 'code', columns: ['code','name','gstin','segment','state','city','creditLimit','approvalStatus'],
      fields: [['code','Customer Code','text',true],['name','Customer Name','text',true],['gstin','GSTIN','text'],['segment','Segment','select',true,['Pharma','Frozen Foods','Dairy','Agriculture','E-commerce','Other']],['state','State','text'],['city','City','text'],['creditLimit','Credit Limit','text'],['paymentTerms','Payment Terms','text'],['salesOwner','Sales Owner','text'],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'transporters': {
      key: 'transporters', title: 'Transporter Master', singular: 'Transporter', eyebrow: 'Business Partner Master', description: 'Control logistics partners, contact, GPS and insurance readiness.', icon: 'TR', primary: 'name', code: 'code', columns: ['code','name','gstin','serviceType','contact','gpsTracking','insurance','approvalStatus'],
      fields: [['code','Transporter Code','text',true],['name','Transporter Name','text',true],['gstin','GSTIN','text'],['serviceType','Service Type','text'],['contact','Contact Person','text'],['phone','Phone','tel'],['email','Email','email'],['gpsTracking','GPS Tracking','select',true,['Yes','No']],['insurance','Insurance Validity','text'],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'machines': {
      key: 'machines', title: 'Machines & Equipment', singular: 'Machine', eyebrow: 'Asset Master', description: 'Maintain production and cold-chain equipment with capacity and maintenance policy.', icon: 'MC', primary: 'name', code: 'code', columns: ['code','name','plant','machineType','capacity','maintenanceCycle','iotEnabled','approvalStatus'],
      fields: [['code','Machine Code','text',true],['name','Machine Name','text',true],['plant','Plant','select',true,()=>optionsFrom('plants','name')],['machineType','Machine Type','text',true],['manufacturer','Manufacturer','text'],['model','Model','text'],['serialNo','Serial Number','text'],['commissioned','Commissioning Date','date'],['capacity','Capacity','text'],['maintenanceCycle','Maintenance Cycle','text'],['iotEnabled','IoT Enabled','select',true,['Yes','No']],['approvalStatus','Approval Status','select',true,['draft','review','approved']]]
    },
    'approval-workflows': {
      key: 'approvalWorkflows', title: 'Approval Workflows', singular: 'Approval Workflow', eyebrow: 'Governance Configuration', description: 'Configure maker-checker approvals, steps, SLAs and escalation.', icon: 'WF', primary: 'name', code: 'code', columns: ['code','name','module','trigger','steps','sla','version','approvalStatus'],
      fields: [['code','Workflow Code','text',true],['name','Workflow Name','text',true],['module','Module','text',true],['trigger','Trigger','text',true],['steps','Approval Steps','textarea',true],['sla','SLA','text'],['escalation','Escalation Role','text'],['version','Version','text'],['approvalStatus','Workflow Status','select',true,['draft','active','inactive']]]
    },
    'change-requests': {
      key: 'changeRequests', title: 'Master Change Requests', singular: 'Change Request', eyebrow: 'Governance Workspace', description: 'Track all controlled master-data changes through review and approval.', icon: 'CR', primary: 'change', code: 'requestNo', columns: ['requestNo','recordType','recordCode','change','requestedBy','owner','priority','approvalStatus'],
      fields: [['requestNo','Request No.','text',true],['recordType','Record Type','text',true],['recordCode','Record Code','text',true],['change','Requested Change','textarea',true],['requestedBy','Requested By','text',true],['requestedAt','Requested At','text'],['owner','Current Owner','text'],['priority','Priority','select',true,['Low','Medium','High','Critical']],['approvalStatus','Status','select',true,['draft','pending','review','approved','rejected']]]
    },
    'users': {
      key: 'users', title: 'Users', singular: 'User', eyebrow: 'Access Control', description: 'Manage user identity, role, data scope and MFA readiness.', icon: 'US', primary: 'name', code: 'employeeId', columns: ['employeeId','name','email','role','location','department','mfa','approvalStatus'],
      fields: [['employeeId','Employee ID','text',true],['name','Full Name','text',true],['email','Email','email',true],['role','Role','select',true,()=>optionsFrom('roles','name')],['location','Data Scope / Location','text'],['department','Department','text'],['mfa','MFA Status','select',true,['Enabled','Pending','Disabled']],['approvalStatus','User Status','select',true,['active','inactive','locked']]]
    },
    'roles': {
      key: 'roles', title: 'Roles', singular: 'Role', eyebrow: 'Access Control', description: 'Define functional roles, permission packages and data scope.', icon: 'RL', primary: 'name', code: 'code', columns: ['code','name','type','users','permissions','dataScope','approvalStatus'],
      fields: [['code','Role Code','text',true],['name','Role Name','text',true],['type','Role Type','select',true,['System','Operational','Read Only','External']],['users','Assigned Users','number'],['permissions','Permission Summary','textarea'],['dataScope','Data Scope','text'],['approvalStatus','Role Status','select',true,['active','inactive','draft']]]
    },
    'number-series': {
      key: 'numberSeries', title: 'Number Series', singular: 'Number Series', eyebrow: 'System Configuration', description: 'Control automatic codes and document numbering by module.', icon: 'NS', primary: 'module', code: 'prefix', columns: ['module','pattern','nextNumber','reset','preview','approvalStatus'],
      fields: [['module','Module','text',true],['prefix','Prefix','text'],['pattern','Pattern','text',true],['nextNumber','Next Number','text',true],['reset','Reset Policy','select',true,['Never','Yearly','Monthly','Daily']],['preview','Preview','text'],['approvalStatus','Status','select',true,['active','inactive','draft']]]
    },
    'sla-policies': {
      key: 'slaPolicies', title: 'SLA & Escalation Policies', singular: 'SLA Policy', eyebrow: 'Governance Configuration', description: 'Define response deadlines, warning thresholds and escalation owners.', icon: 'SL', primary: 'name', code: 'code', columns: ['code','name','appliesTo','target','warningAt','escalateAt','escalationRole','approvalStatus'],
      fields: [['code','SLA Code','text',true],['name','SLA Name','text',true],['appliesTo','Applies To','text',true],['target','Target Duration','text',true],['warningAt','Warning At','text'],['escalateAt','Escalate At','text'],['escalationRole','Escalation Role','text'],['calendar','Calendar','select',true,['24x7','Business Hours']],['approvalStatus','Status','select',true,['active','inactive','review']]]
    },
    'document-rules': {
      key: 'documentRules', title: 'Document Rules', singular: 'Document Rule', eyebrow: 'Compliance Configuration', description: 'Set required evidence, file policy and retention by master entity.', icon: 'DR', primary: 'name', code: 'code', columns: ['code','name','entity','mandatory','maxSize','allowedTypes','retention','approvalStatus'],
      fields: [['code','Rule Code','text',true],['name','Rule Name','text',true],['entity','Master Entity','text',true],['mandatory','Mandatory Documents','textarea',true],['optional','Optional Documents','textarea'],['maxSize','Maximum File Size','text'],['allowedTypes','Allowed Types','text'],['retention','Retention Period','text'],['approvalStatus','Status','select',true,['active','inactive','draft']]]
    },
    'notification-templates': {
      key: 'notificationTemplates', title: 'Notification Templates', singular: 'Notification Template', eyebrow: 'Communication Configuration', description: 'Maintain event-driven notification subjects, recipients and channels.', icon: 'NT', primary: 'name', code: 'code', columns: ['code','name','channel','subject','recipient','trigger','language','approvalStatus'],
      fields: [['code','Template Code','text',true],['name','Template Name','text',true],['channel','Channel','select',true,['Email','In-App','Email + In-App','SMS','WhatsApp']],['subject','Subject','text',true],['recipient','Recipient Rule','text',true],['trigger','Trigger Event','text',true],['language','Language','select',true,['English','Hindi']],['approvalStatus','Status','select',true,['active','inactive','draft']]]
    },
    'api-connections': {
      key: 'apiConnections', title: 'API & Integration Connections', singular: 'API Connection', eyebrow: 'Integration Configuration', description: 'Track configured providers, environment and connection health without exposing secrets.', icon: 'AP', primary: 'name', code: 'code', columns: ['code','name','type','auth','environment','health','lastTest','approvalStatus'],
      fields: [['code','Connection Code','text',true],['name','Connection Name','text',true],['type','Connection Type','select',true,['REST API','SOAP','OAuth 2.0','SMTP','SFTP','Browser SDK']],['baseUrl','Base URL / Host','text'],['auth','Authentication','text'],['environment','Environment','select',true,['Demo','Staging','Production','Future']],['health','Health','select',true,['healthy','pending','failed','disabled']],['lastTest','Last Test','text'],['approvalStatus','Status','select',true,['active','inactive','draft']]]
    },
    'data-imports': {
      key: 'dataImports', title: 'Import / Export Center', singular: 'Import Job', eyebrow: 'Data Administration', description: 'Upload CSV master files, preview validation and export clean data.', icon: 'IM', primary: 'file', code: 'file', columns: ['file','entity','rows','valid','invalid','duplicates','result','approvalStatus'],
      fields: []
    },
    'audit-logs': {
      key: 'auditLogs', title: 'Immutable Audit Trail', singular: 'Audit Event', eyebrow: 'Audit & Compliance', description: 'Read-only evidence of master creation, change, approval, archive and export actions.', icon: 'AU', primary: 'record', code: 'event', columns: ['event','module','record','user','role','timestamp','ip','approvalStatus'], fields: []
    }
  };

  function optionsFrom(key, field) {
    return (state.db[key] || []).filter(item => item.status !== 'archived').map(item => item[field]).filter(Boolean);
  }

  function resolveFieldOptions(field) {
    const options = field[4];
    if (typeof options === 'function') return options();
    return Array.isArray(options) ? options : [];
  }

  function pendingApprovalCount() {
    return Object.values(registry).reduce((sum, config) => {
      return sum + (state.db[config.key] || []).filter(record => ['review','pending','draft'].includes(String(record.approvalStatus || '').toLowerCase())).length;
    }, 0);
  }

  function openDataIssueCount() {
    return (state.db.dataQualityIssues || []).filter(issue => !['resolved','closed'].includes(String(issue.approvalStatus || '').toLowerCase())).length;
  }

  function moduleCount(route) {
    const config = registry[route];
    if (!config) return 0;
    return (state.db[config.key] || []).filter(record => record.status !== 'archived').length;
  }

  function addAudit(event, module, record, summary) {
    const logs = state.db.auditLogs || (state.db.auditLogs = []);
    logs.unshift({
      id: uid('AUD'),
      event,
      module,
      record,
      user: state.session.name,
      role: titleCase(state.session.role),
      timestamp: new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date()),
      ip: 'Browser Demo',
      summary,
      approvalStatus: 'completed',
      status: 'active',
      createdAt: nowIso(),
      updatedAt: nowIso()
    });
    saveDb();
  }

  function toast(title, message, type = 'info', duration = 3600) {
    const root = byId('toast-root');
    if (!root) return;
    const icon = { success: '✓', danger: '!', warning: '⚠', info: 'i' }[type] || 'i';
    const item = document.createElement('div');
    item.className = 'toast';
    item.innerHTML = `<div class="toast-icon">${icon}</div><div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p></div><button class="toast-close" aria-label="Close">×</button>`;
    root.appendChild(item);
    qs('.toast-close', item).addEventListener('click', () => item.remove());
    setTimeout(() => item.remove(), duration);
  }

  function parseRoute() {
    const hash = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const [route, id] = hash.split('/');
    state.route = route || 'dashboard';
    state.routeId = id || null;
    state.page = 1;
    state.selectedRows.clear();
  }

  function go(route, id = null) {
    const hash = id ? `#/${route}/${id}` : `#/${route}`;
    if (location.hash === hash) {
      parseRoute();
      render();
    } else {
      location.hash = hash;
    }
  }

  function statusBadge(value) {
    const clean = String(value || 'active').toLowerCase().replace(/\s+/g, '-');
    return `<span class="status status-${escapeHtml(clean)}">${escapeHtml(titleCase(value || 'active'))}</span>`;
  }

  function activeNav(route) {
    if (state.route === route) return true;
    const config = registry[route];
    return Boolean(config && state.route === `${route}-detail`);
  }

  function appShell(content, pageMeta = {}) {
    const sidebarClasses = `sidebar${state.ui.sidebarOpen ? ' open' : ''}`;
    const overlay = state.ui.sidebarOpen ? '<div class="mobile-overlay" data-action="close-sidebar"></div>' : '';
    const navHtml = NAV_GROUPS.map(group => `
      <div class="nav-section">
        <div class="nav-title">${escapeHtml(group.title)}</div>
        ${group.items.map(item => {
          const badge = typeof item[3] === 'function' ? item[3]() : null;
          return `<button class="nav-item ${activeNav(item[0]) ? 'active' : ''}" data-nav="${item[0]}">
            <span class="nav-icon">${escapeHtml(item[1])}</span>
            <span class="nav-label">${escapeHtml(item[2])}</span>
            ${badge ? `<span class="nav-badge">${badge}</span>` : ''}
          </button>`;
        }).join('')}
      </div>
    `).join('');

    const roleLabel = titleCase(state.session.role);
    const initials = state.session.name.split(' ').map(x => x[0]).join('').slice(0,2).toUpperCase();
    const title = pageMeta.title || 'Master Data & Configuration';
    const subtitle = pageMeta.subtitle || 'Enterprise Control Center';

    return `
      <div class="shell">
        ${overlay}
        <aside class="${sidebarClasses}">
          <div class="sidebar-brand">
            <div class="logo-mark">T90</div>
            <div class="brand-copy"><strong>Tan90 ERP</strong><span>Master Data Control</span></div>
          </div>
          <div class="sidebar-scroll">${navHtml}</div>
          <div class="sidebar-user">
            <div class="user-card">
              <div class="avatar">${escapeHtml(initials)}</div>
              <div class="user-meta"><strong>${escapeHtml(state.session.name)}</strong><span>${escapeHtml(roleLabel)}</span></div>
              <button class="icon-btn" data-action="logout" title="Logout">↗</button>
            </div>
          </div>
        </aside>
        <section class="main-shell">
          <header class="topbar">
            <button class="icon-btn mobile-menu" data-action="toggle-sidebar" aria-label="Menu">☰</button>
            <div class="topbar-title"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div>
            <div class="topbar-spacer"></div>
            <button class="search-launch" data-action="command"><span class="search-glyph">⌕</span><span>Search masters or actions</span><kbd>Ctrl K</kbd></button>
            <button class="icon-btn" data-action="toggle-theme" title="Toggle theme">◐</button>
            <button class="icon-btn notification-dot" data-action="notifications" title="Notifications">◉</button>
          </header>
          <main class="content">${content}</main>
        </section>
        ${mobileBottomNav()}
      </div>
    `;
  }

  function mobileBottomNav() {
    const items = [
      ['dashboard','⌂','Home'],
      ['items','◇','Items'],
      ['vendors','◎','Vendors'],
      ['approval-queue','✓','Approvals'],
      ['settings','⚙','Settings']
    ];
    return `<nav class="mobile-bottom-nav">${items.map(item => `<button class="bottom-nav-item ${state.route === item[0] ? 'active' : ''}" data-nav="${item[0]}"><strong>${item[1]}</strong>${item[2]}</button>`).join('')}</nav>`;
  }

  function pageHeader(config, extraActions = '') {
    const createAllowed = can('create') && config.fields && config.fields.length;
    return `
      <div class="page-head">
        <div class="page-title">
          <p class="eyebrow">${escapeHtml(config.eyebrow || 'Master Data')}</p>
          <h2>${escapeHtml(config.title)}</h2>
          <p>${escapeHtml(config.description || '')}</p>
        </div>
        <div class="page-actions">
          ${can('export') ? `<button class="btn btn-ghost" data-action="export-current">⇩ Export CSV</button>` : ''}
          ${extraActions}
          ${createAllowed ? `<button class="btn btn-primary" data-action="create-record">＋ Add ${escapeHtml(config.singular)}</button>` : ''}
        </div>
      </div>
    `;
  }

  function renderDashboard() {
    const activeItems = (state.db.items || []).filter(x => x.status === 'active').length;
    const pending = pendingApprovalCount();
    const vendors = (state.db.vendors || []).length;
    const locations = (state.db.locations || []).length;
    const qualityIssues = openDataIssueCount();
    const modules = [
      ['legal-entities','Legal Entities','Company, statutory and fiscal setup'],
      ['plants','Plants & Units','Manufacturing and warehouse unit setup'],
      ['warehouses','Warehouses','Capacity, temperature and bin control'],
      ['items','Item / SKU Master','Chemicals, panels, packaging and FG'],
      ['vendors','Vendor Master','GST, portal and commercial terms'],
      ['quality-parameters','Quality Parameters','Acceptance and sampling criteria'],
      ['approval-workflows','Approval Workflows','Maker-checker and escalation'],
      ['data-quality','Data Quality Center','Duplicates, missing fields and conflicts']
    ];

    const kpis = [
      ['Active SKUs', activeItems, 'Authoritative product records', 'positive'],
      ['Pending Approvals', pending, 'Records awaiting action', pending > 5 ? 'warning' : 'positive'],
      ['Approved Vendors', vendors, 'Business partner records', 'positive'],
      ['Operating Locations', locations, 'Plants and warehouses', 'positive'],
      ['Data Quality Issues', qualityIssues, 'Critical and warning items', qualityIssues ? 'danger' : 'positive']
    ];

    const approvalRows = collectApprovalQueue().slice(0, 6);
    const recentAudit = (state.db.auditLogs || []).slice(0, 5);
    const completeness = calculateCompleteness();

    const body = `
      <div class="page-head">
        <div class="page-title"><p class="eyebrow">Master Data & Configuration</p><h2>Enterprise Control Center</h2><p>One trusted workspace to control Tan90 organization, locations, products, vendors, quality, access and governed changes.</p></div>
        <div class="page-actions"><button class="btn btn-ghost" data-action="reset-demo">↻ Reset Demo</button><button class="btn btn-primary" data-nav="approval-queue">Review Approvals</button></div>
      </div>
      <div class="flow-ribbon">
        <span class="flow-node active">1. Create Master</span><span class="flow-arrow">→</span>
        <span class="flow-node">2. Validate</span><span class="flow-arrow">→</span>
        <span class="flow-node">3. Submit</span><span class="flow-arrow">→</span>
        <span class="flow-node">4. Maker-Checker Approval</span><span class="flow-arrow">→</span>
        <span class="flow-node">5. Publish & Audit</span>
      </div>
      <section class="kpi-grid">
        ${kpis.map(kpi => `<article class="card kpi-card"><div class="kpi-label">${kpi[0]}</div><div class="kpi-value">${formatNumber(kpi[1])}</div><div class="kpi-trend ${kpi[3]}">${kpi[2]}</div></article>`).join('')}
      </section>
      <section class="module-grid">
        ${modules.map(module => `<article class="card module-card" data-nav="${module[0]}"><div class="module-icon">${registry[module[0]]?.icon || 'MD'}</div><span class="module-count">${moduleCount(module[0])} records</span><h3>${module[1]}</h3><p>${module[2]}</p></article>`).join('')}
      </section>
      <section class="grid grid-3" style="margin-top:16px">
        <article class="card span-2">
          <div class="card-head"><div><h3>Approval Queue</h3><p>Records that require maker-checker action</p></div><button class="btn btn-sm btn-ghost" data-nav="approval-queue">View all</button></div>
          <div class="card-body" style="padding:0">
            ${approvalRows.length ? `<div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Record</th><th>Module</th><th>Status</th><th>Owner</th></tr></thead><tbody>${approvalRows.map(row => `<tr data-nav="${row.route}" data-id="${row.id}"><td><div class="cell-main">${escapeHtml(row.name)}</div><div class="cell-sub">${escapeHtml(row.code)}</div></td><td>${escapeHtml(row.module)}</td><td>${statusBadge(row.status)}</td><td>${escapeHtml(row.owner)}</td></tr>`).join('')}</tbody></table></div>` : emptyState('✓','No pending approvals','All master records are currently clear.')}
          </div>
        </article>
        <article class="card">
          <div class="card-head"><div><h3>Master Completeness</h3><p>Required-field health by domain</p></div></div>
          <div class="card-body bar-list">${completeness.map(row => `<div class="bar-row"><div class="bar-label">${row.name}</div><div class="progress"><span style="width:${row.score}%"></span></div><div class="bar-value">${row.score}%</div></div>`).join('')}</div>
        </article>
      </section>
      <section class="grid grid-2" style="margin-top:16px">
        <article class="card"><div class="card-head"><div><h3>Recent Master Changes</h3><p>Latest auditable activity</p></div><button class="btn btn-sm btn-ghost" data-nav="audit-logs">Audit trail</button></div><div class="card-body"><div class="timeline">${recentAudit.map(log => `<div class="timeline-item"><span class="timeline-dot"></span><h4>${escapeHtml(log.event)} · ${escapeHtml(log.record)}</h4><p>${escapeHtml(log.user)} · ${escapeHtml(log.timestamp)}<br>${escapeHtml(log.summary)}</p></div>`).join('')}</div></div></article>
        <article class="card"><div class="card-head"><div><h3>Data Governance Health</h3><p>Production-readiness indicators</p></div></div><div class="card-body"><div class="grid grid-2"><div style="display:grid;place-items:center"><div class="data-quality-score" style="--score:82"><div style="position:relative;z-index:1;text-align:center"><strong>82</strong><span>Quality score</span></div></div></div><div class="bar-list"><div class="bar-row" style="grid-template-columns:100px 1fr 32px"><div class="bar-label">GST verified</div><div class="progress"><span style="width:72%"></span></div><div class="bar-value">72%</div></div><div class="bar-row" style="grid-template-columns:100px 1fr 32px"><div class="bar-label">SKU complete</div><div class="progress"><span style="width:91%"></span></div><div class="bar-value">91%</div></div><div class="bar-row" style="grid-template-columns:100px 1fr 32px"><div class="bar-label">Bin mapped</div><div class="progress"><span style="width:84%"></span></div><div class="bar-value">84%</div></div><div class="bar-row" style="grid-template-columns:100px 1fr 32px"><div class="bar-label">Workflows</div><div class="progress"><span style="width:76%"></span></div><div class="bar-value">76%</div></div></div></div></div></article>
      </section>
    `;
    return appShell(body, { title: 'Master Data Control Center', subtitle: 'Governed enterprise configuration' });
  }

  function calculateCompleteness() {
    const entries = [
      ['Organization', ['legalEntities','businessUnits','plants','locations']],
      ['Warehouse', ['warehouses','storageLayouts']],
      ['Product', ['itemCategories','items','uoms','hsnTaxes']],
      ['Partners', ['vendors','vendorContacts','transporters']],
      ['Governance', ['approvalWorkflows','slaPolicies','documentRules']]
    ];
    return entries.map(([name, keys]) => {
      let total = 0;
      let complete = 0;
      keys.forEach(key => {
        (state.db[key] || []).forEach(record => {
          Object.keys(record).forEach(field => {
            if (['id','createdAt','updatedAt','status'].includes(field)) return;
            total += 1;
            if (record[field] !== '' && record[field] != null) complete += 1;
          });
        });
      });
      return { name, score: total ? Math.round((complete / total) * 100) : 0 };
    });
  }

  function collectApprovalQueue() {
    const ownerMap = {
      vendors: 'Finance / Procurement', items: 'QC / Finance', locations: 'Finance', plants: 'VP Operations', changeRequests: 'Assigned Owner'
    };
    const rows = [];
    Object.entries(registry).forEach(([route, config]) => {
      (state.db[config.key] || []).forEach(record => {
        const status = String(record.approvalStatus || '').toLowerCase();
        if (!['draft','review','pending'].includes(status)) return;
        rows.push({
          route,
          id: record.id,
          module: config.title,
          name: record[config.primary] || record.name || record.file || 'Record',
          code: record[config.code] || '',
          status,
          owner: ownerMap[config.key] || 'Master Data Manager',
          updatedAt: record.updatedAt || record.createdAt
        });
      });
    });
    return rows.sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  function renderApprovalQueue() {
    const rows = collectApprovalQueue();
    const body = `
      <div class="page-head"><div class="page-title"><p class="eyebrow">Governance Workspace</p><h2>Approval Queue</h2><p>Maker-checker workspace for draft, pending and review-stage master records.</p></div><div class="page-actions"><button class="btn btn-ghost" data-action="export-approval">⇩ Export Queue</button></div></div>
      <section class="kpi-grid"><article class="card kpi-card"><div class="kpi-label">Total Pending</div><div class="kpi-value">${rows.length}</div><div class="kpi-trend warning">Requires action</div></article><article class="card kpi-card"><div class="kpi-label">Draft</div><div class="kpi-value">${rows.filter(x=>x.status==='draft').length}</div><div class="kpi-trend">Not submitted</div></article><article class="card kpi-card"><div class="kpi-label">In Review</div><div class="kpi-value">${rows.filter(x=>x.status==='review').length}</div><div class="kpi-trend warning">Approver assigned</div></article><article class="card kpi-card"><div class="kpi-label">Pending</div><div class="kpi-value">${rows.filter(x=>x.status==='pending').length}</div><div class="kpi-trend danger">Awaiting owner</div></article></section>
      <div class="toolbar"><div class="toolbar-search"><span class="search-glyph">⌕</span><input data-filter="approval-search" placeholder="Search record, code or module"></div><select data-filter="approval-status"><option value="all">All statuses</option><option value="draft">Draft</option><option value="review">Review</option><option value="pending">Pending</option></select></div>
      <div class="table-wrap"><table><thead><tr><th>Record</th><th>Module</th><th>Status</th><th>Owner</th><th>Updated</th><th style="text-align:right">Actions</th></tr></thead><tbody id="approval-body">${approvalTableRows(rows)}</tbody></table></div>
      <div class="mobile-card-list" id="approval-mobile">${approvalMobileRows(rows)}</div>
    `;
    return appShell(body, { title: 'Approval Queue', subtitle: `${rows.length} records awaiting governance action` });
  }

  function approvalTableRows(rows) {
    if (!rows.length) return `<tr><td colspan="6">${emptyState('✓','No approval records','Everything is approved or active.')}</td></tr>`;
    return rows.map(row => `<tr data-nav="${row.route}" data-id="${row.id}"><td><div class="cell-main">${escapeHtml(row.name)}</div><div class="cell-sub code">${escapeHtml(row.code)}</div></td><td>${escapeHtml(row.module)}</td><td>${statusBadge(row.status)}</td><td>${escapeHtml(row.owner)}</td><td>${formatDateTime(row.updatedAt)}</td><td><div class="row-actions">${can('approve') ? `<button class="btn btn-sm btn-success" data-action="quick-approve" data-route="${row.route}" data-id="${row.id}">Approve</button><button class="btn btn-sm btn-danger" data-action="quick-reject" data-route="${row.route}" data-id="${row.id}">Reject</button>` : `<button class="btn btn-sm btn-ghost">View</button>`}</div></td></tr>`).join('');
  }

  function approvalMobileRows(rows) {
    return rows.map(row => `<article class="mobile-record" data-nav="${row.route}" data-id="${row.id}"><div class="mobile-record-head"><div><h4>${escapeHtml(row.name)}</h4><p>${escapeHtml(row.module)} · ${escapeHtml(row.code)}</p></div>${statusBadge(row.status)}</div><div class="mobile-record-grid"><div class="mobile-record-field"><span>Owner</span><strong>${escapeHtml(row.owner)}</strong></div><div class="mobile-record-field"><span>Updated</span><strong>${formatDateTime(row.updatedAt)}</strong></div></div></article>`).join('');
  }

  function renderGenericList(route) {
    const config = registry[route];
    if (!config) return renderNotFound();
    const allRows = state.db[config.key] || [];
    let rows = allRows.slice();
    if (state.search) {
      const term = state.search.toLowerCase();
      rows = rows.filter(row => Object.values(row).some(value => String(value ?? '').toLowerCase().includes(term)));
    }
    if (state.statusFilter !== 'all') rows = rows.filter(row => String(row.status || '').toLowerCase() === state.statusFilter);
    if (state.approvalFilter !== 'all') rows = rows.filter(row => String(row.approvalStatus || '').toLowerCase() === state.approvalFilter);
    if (state.sortKey) {
      rows.sort((a,b) => {
        const av = String(a[state.sortKey] ?? '').toLowerCase();
        const bv = String(b[state.sortKey] ?? '').toLowerCase();
        return state.sortDir === 'asc' ? av.localeCompare(bv, undefined, { numeric: true }) : bv.localeCompare(av, undefined, { numeric: true });
      });
    }
    const pageSize = Number(state.ui.pageSize || 10);
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (state.page > pages) state.page = pages;
    const start = (state.page - 1) * pageSize;
    const pageRows = rows.slice(start, start + pageSize);

    const extra = route === 'vendors' ? `<button class="btn btn-secondary" data-action="verify-selected-gst">✓ Verify GST</button>` : '';
    const header = pageHeader(config, extra);
    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-search"><span class="search-glyph">⌕</span><input id="list-search" value="${escapeHtml(state.search)}" placeholder="Search ${escapeHtml(config.title.toLowerCase())}"></div>
        <select id="approval-filter"><option value="all">All approvals</option>${['draft','review','pending','approved','active','inactive'].map(value => `<option value="${value}" ${state.approvalFilter === value ? 'selected' : ''}>${titleCase(value)}</option>`).join('')}</select>
        <select id="status-filter"><option value="all">All records</option><option value="active" ${state.statusFilter==='active'?'selected':''}>Active</option><option value="archived" ${state.statusFilter==='archived'?'selected':''}>Archived</option></select>
        <select id="page-size"><option value="10" ${pageSize===10?'selected':''}>10 / page</option><option value="25" ${pageSize===25?'selected':''}>25 / page</option><option value="50" ${pageSize===50?'selected':''}>50 / page</option></select>
      </div>
    `;
    const columns = config.columns || [];
    const table = `
      <div class="table-wrap">
        <table>
          <thead><tr><th><input type="checkbox" id="select-all" style="width:15px;min-height:auto"></th>${columns.map(column => `<th><button class="sort-button" data-sort="${column}" style="border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-transform:inherit;letter-spacing:inherit">${escapeHtml(titleCase(column))}${state.sortKey === column ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}<th style="text-align:right">Actions</th></tr></thead>
          <tbody>${pageRows.length ? pageRows.map(record => genericTableRow(config, route, record, columns)).join('') : `<tr><td colspan="${columns.length + 2}">${emptyState('⌕','No matching records','Try changing the filters or create a new master record.')}</td></tr>`}</tbody>
        </table>
        <div class="table-footer"><span>Showing ${rows.length ? start + 1 : 0}–${Math.min(start + pageSize, rows.length)} of ${rows.length} records</span><div class="pagination">${Array.from({length:pages},(_,i)=>`<button class="page-btn ${state.page===i+1?'active':''}" data-page="${i+1}">${i+1}</button>`).join('')}</div></div>
      </div>
      <div class="mobile-card-list">${pageRows.length ? pageRows.map(record => genericMobileRecord(config, route, record, columns)).join('') : emptyState('⌕','No matching records','Change filters or create a new record.')}</div>
    `;
    const bulk = state.selectedRows.size ? `<div class="card" style="position:fixed;z-index:65;left:50%;bottom:78px;transform:translateX(-50%);padding:9px 12px;display:flex;align-items:center;gap:10px"><strong>${state.selectedRows.size} selected</strong><button class="btn btn-sm btn-ghost" data-action="bulk-export">Export</button>${can('archive') ? `<button class="btn btn-sm btn-danger" data-action="bulk-archive">Archive</button>` : ''}<button class="btn btn-sm btn-ghost" data-action="clear-selection">Clear</button></div>` : '';
    return appShell(header + toolbar + table + bulk, { title: config.title, subtitle: `${rows.length} visible records · ${allRows.length} total` });
  }

  function genericTableRow(config, route, record, columns) {
    return `<tr data-row-nav="${route}" data-id="${record.id}"><td><input type="checkbox" class="row-select" data-id="${record.id}" ${state.selectedRows.has(String(record.id)) ? 'checked' : ''} style="width:15px;min-height:auto"></td>${columns.map((column,index) => `<td>${renderCell(record, column, index === 0)}</td>`).join('')}<td><div class="row-actions"><button class="btn btn-sm btn-ghost" data-action="view-record" data-id="${record.id}">View</button>${can('edit') && record.status !== 'archived' && config.fields.length ? `<button class="btn btn-sm btn-secondary" data-action="edit-record" data-id="${record.id}">Edit</button>` : ''}${can('archive') && record.status !== 'archived' ? `<button class="btn btn-sm btn-danger" data-action="archive-record" data-id="${record.id}">Archive</button>` : ''}${can('archive') && record.status === 'archived' ? `<button class="btn btn-sm btn-success" data-action="restore-record" data-id="${record.id}">Restore</button>` : ''}</div></td></tr>`;
  }

  function genericMobileRecord(config, route, record, columns) {
    const fields = columns.slice(1,5);
    return `<article class="mobile-record" data-row-nav="${route}" data-id="${record.id}"><div class="mobile-record-head"><div><h4>${escapeHtml(record[config.primary] || record.name || record.file || 'Record')}</h4><p class="code">${escapeHtml(record[config.code] || '')}</p></div>${statusBadge(record.approvalStatus || record.status)}</div><div class="mobile-record-grid">${fields.map(field => `<div class="mobile-record-field"><span>${escapeHtml(titleCase(field))}</span><strong>${escapeHtml(record[field] ?? '—')}</strong></div>`).join('')}</div></article>`;
  }

  function renderCell(record, column, primary = false) {
    const value = record[column];
    if (column === 'status' || column === 'approvalStatus' || column === 'gstStatus' || column === 'health' || column === 'result' || column === 'severity') return statusBadge(value);
    if (primary) return `<div class="cell-main">${escapeHtml(value ?? '—')}</div>${record.name && column !== 'name' ? `<div class="cell-sub">${escapeHtml(record.name)}</div>` : ''}`;
    if (column.toLowerCase().includes('code') || ['sku','gstin','hsn','requestNo','prefix'].includes(column)) return `<span class="code">${escapeHtml(value ?? '—')}</span>`;
    return escapeHtml(value ?? '—');
  }

  function renderDetail(route, id) {
    const config = registry[route];
    const record = (state.db[config?.key] || []).find(item => String(item.id) === String(id));
    if (!config || !record) return renderNotFound();
    const fields = Object.entries(record).filter(([key]) => !['id','createdAt','updatedAt'].includes(key));
    const related = findRelatedRecords(route, record);
    const logs = (state.db.auditLogs || []).filter(log => String(log.record || '').includes(String(record[config.code] || record[config.primary] || ''))).slice(0,8);
    const body = `
      <div class="page-head"><div class="page-title"><p class="eyebrow">${escapeHtml(config.title)} / Detail</p><h2>${escapeHtml(record[config.primary] || config.singular)}</h2><p class="code">${escapeHtml(record[config.code] || '')}</p></div><div class="page-actions"><button class="btn btn-ghost" data-nav="${route}">← Back</button>${can('edit') && config.fields.length && record.status !== 'archived' ? `<button class="btn btn-secondary" data-action="edit-record" data-id="${record.id}">Edit</button>` : ''}${can('approve') && ['draft','review','pending'].includes(String(record.approvalStatus || '').toLowerCase()) ? `<button class="btn btn-success" data-action="approve-record" data-id="${record.id}">Approve</button>` : ''}</div></div>
      <div class="detail-layout">
        <section class="card"><div class="card-head"><div><h3>Record Summary</h3><p>Current approved and operational values</p></div>${statusBadge(record.approvalStatus || record.status)}</div><div class="card-body"><div class="detail-summary">${fields.map(([key,value]) => `<div class="detail-field"><span>${escapeHtml(titleCase(key))}</span><strong>${escapeHtml(typeof value === 'object' ? JSON.stringify(value) : value ?? '—')}</strong></div>`).join('')}</div></div></section>
        <aside class="card"><div class="card-head"><div><h3>Control Information</h3><p>Governance and audit metadata</p></div></div><div class="card-body"><div class="timeline"><div class="timeline-item"><span class="timeline-dot"></span><h4>Created</h4><p>${formatDateTime(record.createdAt)}<br>By ${escapeHtml(record.createdBy || 'Demo Seeder')}</p></div><div class="timeline-item"><span class="timeline-dot"></span><h4>Last Updated</h4><p>${formatDateTime(record.updatedAt)}<br>Status: ${escapeHtml(titleCase(record.approvalStatus || record.status))}</p></div><div class="timeline-item"><span class="timeline-dot"></span><h4>Data Steward</h4><p>${escapeHtml(record.owner || 'Master Data Manager')}</p></div></div></div></aside>
      </div>
      <section class="grid grid-2" style="margin-top:15px">
        <article class="card"><div class="card-head"><div><h3>Relationships</h3><p>Connected master records</p></div></div><div class="card-body">${related.length ? related.map(item => `<button class="nav-item" data-nav="${item.route}" data-id="${item.id}"><span class="nav-icon">${registry[item.route]?.icon || 'MD'}</span><span class="nav-label">${escapeHtml(item.label)}</span><span>›</span></button>`).join('') : emptyState('↔','No linked records','Relationships will appear as operational data is connected.')}</div></article>
        <article class="card"><div class="card-head"><div><h3>Record Audit</h3><p>Changes linked to this code or name</p></div></div><div class="card-body">${logs.length ? `<div class="timeline">${logs.map(log => `<div class="timeline-item"><span class="timeline-dot"></span><h4>${escapeHtml(log.event)} · ${escapeHtml(log.user)}</h4><p>${escapeHtml(log.timestamp)}<br>${escapeHtml(log.summary)}</p></div>`).join('')}</div>` : emptyState('AU','No direct audit events','A new audit record will be created on the next change.')}</div></article>
      </section>
    `;
    return appShell(body, { title: `${config.singular} Detail`, subtitle: record[config.code] || record[config.primary] || '' });
  }

  function findRelatedRecords(route, record) {
    const refs = [];
    const targetValues = Object.values(record).map(value => String(value || '').toLowerCase()).filter(Boolean);
    Object.entries(registry).forEach(([otherRoute, config]) => {
      if (otherRoute === route) return;
      (state.db[config.key] || []).forEach(item => {
        const joined = Object.values(item).map(value => String(value || '').toLowerCase());
        if (joined.some(value => targetValues.includes(value))) {
          refs.push({ route: otherRoute, id: item.id, label: `${config.singular}: ${item[config.primary] || item.name || item[config.code]}` });
        }
      });
    });
    return refs.slice(0,10);
  }

  function renderPermissionMatrix() {
    const roles = Object.keys(state.db.permissions || {});
    const permissions = ['view','create','edit','delete','approve','export','settings'];
    const body = `
      <div class="page-head"><div class="page-title"><p class="eyebrow">Access Control</p><h2>Permission Matrix</h2><p>Functional permission controls by role. Changes are audited and only available to Super Admin.</p></div><div class="page-actions"><button class="btn btn-primary" data-action="save-permissions" ${can('settings') ? '' : 'disabled'}>Save Matrix</button></div></div>
      <section class="card"><div class="card-head"><div><h3>Role Permissions</h3><p>Toggle capabilities. Data scope is configured in Role Master.</p></div></div><div class="card-body permission-matrix"><table><thead><tr><th>Role</th>${permissions.map(permission => `<th>${titleCase(permission)}</th>`).join('')}</tr></thead><tbody>${roles.map(role => `<tr><td><div class="cell-main">${escapeHtml(role)}</div></td>${permissions.map(permission => `<td><label class="switch permission-toggle"><input type="checkbox" data-role="${escapeHtml(role)}" data-permission="${permission}" ${state.db.permissions[role][permission] ? 'checked' : ''} ${can('settings') ? '' : 'disabled'}><span class="switch-track"></span></label></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      <section class="grid grid-3" style="margin-top:15px"><article class="card"><div class="card-body"><div class="kpi-label">Maker-Checker</div><div class="kpi-value">Enabled</div><div class="kpi-trend positive">Critical changes require approval</div></div></article><article class="card"><div class="card-body"><div class="kpi-label">Field-level Security</div><div class="kpi-value">18</div><div class="kpi-trend">Sensitive fields protected</div></div></article><article class="card"><div class="card-body"><div class="kpi-label">Data Scope Rules</div><div class="kpi-value">4</div><div class="kpi-trend">Global, entity, plant, own</div></div></article></section>
    `;
    return appShell(body, { title: 'Permission Matrix', subtitle: 'Role-based capabilities and governance' });
  }

  function renderDataQuality() {
    const issues = state.db.dataQualityIssues || [];
    const critical = issues.filter(x => x.severity === 'critical').length;
    const high = issues.filter(x => x.severity === 'high').length;
    const score = 82;
    const body = `
      <div class="page-head"><div class="page-title"><p class="eyebrow">Data Governance</p><h2>Data Quality Center</h2><p>Identify missing fields, duplicates, conflicts, unverified tax data and policy violations before they affect operations.</p></div><div class="page-actions"><button class="btn btn-ghost" data-action="run-quality-scan">↻ Run Quality Scan</button><button class="btn btn-primary" data-action="create-quality-rule">＋ New Rule</button></div></div>
      <section class="grid grid-4"><article class="card"><div class="card-body" style="display:grid;place-items:center"><div class="data-quality-score" style="--score:${score}"><div style="position:relative;z-index:1;text-align:center"><strong>${score}</strong><span>Quality score</span></div></div></div></article><article class="card kpi-card"><div class="kpi-label">Critical</div><div class="kpi-value">${critical}</div><div class="kpi-trend danger">Blocks publication</div></article><article class="card kpi-card"><div class="kpi-label">High</div><div class="kpi-value">${high}</div><div class="kpi-trend warning">Needs review</div></article><article class="card kpi-card"><div class="kpi-label">Total Open</div><div class="kpi-value">${issues.length}</div><div class="kpi-trend">Across all domains</div></article></section>
      <section class="card" style="margin-top:15px"><div class="card-head"><div><h3>Detected Issues</h3><p>Click any issue to open the affected master record</p></div></div><div class="card-body" style="padding:0"><div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Rule</th><th>Entity</th><th>Record</th><th>Issue</th><th>Severity</th><th>Owner</th><th>Status</th><th>Action</th></tr></thead><tbody>${issues.map(issue => `<tr><td class="code">${escapeHtml(issue.rule)}</td><td>${escapeHtml(issue.entity)}</td><td>${escapeHtml(issue.record)}</td><td>${escapeHtml(issue.issue)}</td><td>${statusBadge(issue.severity)}</td><td>${escapeHtml(issue.owner)}</td><td>${statusBadge(issue.approvalStatus)}</td><td><button class="btn btn-sm btn-secondary" data-action="resolve-quality" data-id="${issue.id}">Resolve</button></td></tr>`).join('')}</tbody></table></div></div></section>
    `;
    return appShell(body, { title: 'Data Quality Center', subtitle: `${score}% overall quality · ${issues.length} issues` });
  }

  function renderImportCenter() {
    const jobs = state.db.dataImports || [];
    const body = `
      <div class="page-head"><div class="page-title"><p class="eyebrow">Data Administration</p><h2>Import / Export Center</h2><p>Upload CSV masters, preview validation, map columns and export rejected rows.</p></div><div class="page-actions"><button class="btn btn-ghost" data-action="download-sample">⇩ Download Sample CSV</button><button class="btn btn-primary" data-action="open-import">＋ New Import</button></div></div>
      <div class="stepper"><div class="step active"><span class="step-number">1</span>Upload</div><div class="step"><span class="step-number">2</span>Preview</div><div class="step"><span class="step-number">3</span>Map</div><div class="step"><span class="step-number">4</span>Validate</div><div class="step"><span class="step-number">5</span>Import</div></div>
      <section class="card"><div class="card-body"><div class="import-drop" id="import-drop"><div><div class="upload-glyph">⇧</div><h3>Drop a CSV file here</h3><p>Maximum 10 MB. Data is parsed locally in this demo.</p><input type="file" id="import-file" accept=".csv,text/csv" class="hidden"><button class="btn btn-primary" data-action="choose-import">Choose CSV File</button></div></div><div id="import-preview" style="margin-top:14px"></div></div></section>
      <section class="card" style="margin-top:15px"><div class="card-head"><div><h3>Import History</h3><p>Recent jobs and validation outcomes</p></div></div><div class="card-body" style="padding:0"><div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr><th>File</th><th>Entity</th><th>Rows</th><th>Valid</th><th>Invalid</th><th>Duplicates</th><th>Result</th><th>Started By</th></tr></thead><tbody>${jobs.map(job => `<tr><td><div class="cell-main">${escapeHtml(job.file)}</div><div class="cell-sub">${escapeHtml(job.startedAt)}</div></td><td>${escapeHtml(job.entity)}</td><td>${escapeHtml(job.rows)}</td><td>${escapeHtml(job.valid)}</td><td>${escapeHtml(job.invalid)}</td><td>${escapeHtml(job.duplicates)}</td><td>${statusBadge(job.result)}</td><td>${escapeHtml(job.startedBy)}</td></tr>`).join('')}</tbody></table></div></div></section>
    `;
    return appShell(body, { title: 'Import / Export Center', subtitle: 'CSV-based master data administration' });
  }

  function renderSettings() {
    if (!can('settings')) {
      const body = `<div class="page-head"><div class="page-title"><p class="eyebrow">System Configuration</p><h2>Settings</h2><p>Only Super Admin can modify secrets and global policy.</p></div></div><section class="card">${emptyState('🔒','Read-only access','Your current role cannot update system settings. Use the Admin login for this demo.')}</section>`;
      return appShell(body, { title: 'System Settings', subtitle: 'Restricted configuration' });
    }
    const tabs = [
      ['general','General'],['masterPolicy','Master Policy'],['gst','GST Verification'],['maps','Google Maps'],['email','Email / SMTP'],['security','Security']
    ];
    const settings = state.db.settings || {};
    const body = `
      <div class="page-head"><div class="page-title"><p class="eyebrow">System Configuration</p><h2>Master Data Settings</h2><p>Encrypted provider settings, policy controls and environment configuration.</p></div><div class="page-actions"><button class="btn btn-primary" data-action="save-settings">Save Settings</button></div></div>
      <div class="settings-layout">
        <aside class="card"><div class="card-body settings-nav">${tabs.map(tab => `<button class="${state.settingsTab===tab[0]?'active':''}" data-settings-tab="${tab[0]}">${tab[1]}</button>`).join('')}</div></aside>
        <section class="card"><div class="card-head"><div><h3>${escapeHtml(tabs.find(t=>t[0]===state.settingsTab)?.[1] || 'Settings')}</h3><p>Changes are stored in browser localStorage for this static demo.</p></div></div><div class="card-body"><form id="settings-form" class="form-grid">${settingsFields(state.settingsTab, settings[state.settingsTab] || {})}</form></div><div class="card-foot" style="display:flex;gap:8px;justify-content:flex-end">${['gst','maps','email'].includes(state.settingsTab) ? `<button class="btn btn-ghost" data-action="test-settings" data-group="${state.settingsTab}">Test Configuration</button>` : ''}<button class="btn btn-primary" data-action="save-settings">Save ${escapeHtml(titleCase(state.settingsTab))}</button></div></section>
      </div>
    `;
    return appShell(body, { title: 'System Settings', subtitle: 'Encrypted providers and governance policy' });
  }

  function settingsFields(group, values) {
    const map = {
      general: [['companyName','Company Name','text'],['dateFormat','Date Format','select',['DD MMM YYYY','DD/MM/YYYY','YYYY-MM-DD']],['timezone','Timezone','select',['Asia/Kolkata','UTC']],['currency','Currency','select',['INR','USD','EUR']],['language','Language','select',['English','Hindi']],['theme','Default Theme','select',['dark','light']]],
      masterPolicy: [['approvalRequired','Approval Required','checkbox'],['softDelete','Soft Delete','checkbox'],['makerChecker','Maker-Checker','checkbox'],['effectiveDating','Effective Dating','checkbox'],['duplicateThreshold','Duplicate Similarity Threshold %','number']],
      gst: [['enabled','Enable GST Verification','checkbox'],['endpointTemplate','Endpoint Template','text'],['apiKey','GST API Key','secret'],['timeout','Timeout Seconds','number'],['cacheHours','Success Cache Hours','number']],
      maps: [['enabled','Enable Google Maps','checkbox'],['browserKey','Browser API Key','secret'],['serverKey','Server API Key','secret'],['autocomplete','Address Autocomplete','checkbox'],['gpsRequired','GPS Required for Locations','checkbox']],
      email: [['mailer','Mailer','select',['smtp','log']],['host','SMTP Host','text'],['port','SMTP Port','number'],['username','SMTP Username','text'],['password','SMTP Password','secret'],['encryption','Encryption','select',['ssl','tls','none']],['fromEmail','From Email','email'],['fromName','From Name','text'],['adminAlertEmail','Admin Alert Email','email']],
      security: [['sessionTimeout','Session Timeout Minutes','number'],['mfaRequired','MFA Required','checkbox'],['passwordDays','Password Expiry Days','number'],['ipRestriction','IP Restriction','checkbox'],['auditRetention','Audit Retention','select',['3 Years','5 Years','8 Years','Permanent']]]
    };
    return (map[group] || []).map(field => {
      const [key,label,type,options] = field;
      const value = values[key];
      if (type === 'checkbox') return `<label class="field full"><span class="field-label">${escapeHtml(label)}</span><span class="checkbox"><input type="checkbox" name="${key}" ${value ? 'checked' : ''}> Enabled</span></label>`;
      if (type === 'select') return `<label class="field"><span class="field-label">${escapeHtml(label)}</span><select name="${key}">${options.map(option => `<option value="${escapeHtml(option)}" ${String(value)===String(option)?'selected':''}>${escapeHtml(option)}</option>`).join('')}</select></label>`;
      if (type === 'secret') return `<label class="field"><span class="field-label">${escapeHtml(label)} <span class="optional">Encrypted / masked</span></span><div class="secret-field"><input type="password" name="${key}" value="${escapeHtml(value || '')}" placeholder="Leave blank to keep current"><button type="button" data-action="toggle-secret">Show</button></div></label>`;
      return `<label class="field"><span class="field-label">${escapeHtml(label)}</span><input type="${type}" name="${key}" value="${escapeHtml(value ?? '')}"></label>`;
    }).join('');
  }

  function renderAuditLogs() {
    state.route = 'audit-logs';
    return renderGenericList('audit-logs');
  }

  function renderNotFound() {
    const body = `<section class="card">${emptyState('404','Page not found','The requested module or record does not exist.', '<button class="btn btn-primary" data-nav="dashboard">Return to Dashboard</button>')}</section>`;
    return appShell(body, { title: 'Not Found', subtitle: 'Tan90 Master Data' });
  }

  function emptyState(icon, title, text, action = '') {
    return `<div class="empty-state"><div><div class="empty-icon">${icon}</div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>${action}</div></div>`;
  }

  function render() {
    parseRoute();
    document.body.classList.toggle('light-theme', state.ui.theme === 'light');
    let html;
    if (state.route === 'dashboard') html = renderDashboard();
    else if (state.route === 'approval-queue') html = renderApprovalQueue();
    else if (state.route === 'permission-matrix') html = renderPermissionMatrix();
    else if (state.route === 'data-quality') html = renderDataQuality();
    else if (state.route === 'data-imports') html = renderImportCenter();
    else if (state.route === 'settings') html = renderSettings();
    else if (registry[state.route]) html = state.routeId ? renderDetail(state.route, state.routeId) : renderGenericList(state.route);
    else html = renderNotFound();
    byId('app').innerHTML = html;
    bindEvents();
  }

  function bindEvents() {
    qsa('[data-nav]').forEach(element => element.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const route = element.dataset.nav;
      const id = element.dataset.id || null;
      state.ui.sidebarOpen = false;
      saveUi();
      go(route, id);
    }));
    qsa('[data-row-nav]').forEach(element => element.addEventListener('click', event => {
      if (event.target.closest('button,input,a')) return;
      go(element.dataset.rowNav, element.dataset.id);
    }));
    qsa('[data-action]').forEach(element => element.addEventListener('click', handleAction));
    qsa('[data-page]').forEach(button => button.addEventListener('click', () => { state.page = Number(button.dataset.page); render(); }));
    qsa('[data-sort]').forEach(button => button.addEventListener('click', () => {
      const key = button.dataset.sort;
      if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.sortKey = key; state.sortDir = 'asc'; }
      render();
    }));
    qsa('[data-settings-tab]').forEach(button => button.addEventListener('click', () => { state.settingsTab = button.dataset.settingsTab; render(); }));
    const search = byId('list-search');
    if (search) search.addEventListener('input', debounce(() => { state.search = search.value; state.page = 1; render(); }, 250));
    const approvalFilter = byId('approval-filter');
    if (approvalFilter) approvalFilter.addEventListener('change', () => { state.approvalFilter = approvalFilter.value; state.page = 1; render(); });
    const statusFilter = byId('status-filter');
    if (statusFilter) statusFilter.addEventListener('change', () => { state.statusFilter = statusFilter.value; state.page = 1; render(); });
    const pageSize = byId('page-size');
    if (pageSize) pageSize.addEventListener('change', () => { state.ui.pageSize = Number(pageSize.value); state.page = 1; saveUi(); render(); });
    const selectAll = byId('select-all');
    if (selectAll) selectAll.addEventListener('change', () => {
      qsa('.row-select').forEach(box => { box.checked = selectAll.checked; if (box.checked) state.selectedRows.add(String(box.dataset.id)); else state.selectedRows.delete(String(box.dataset.id)); });
      render();
    });
    qsa('.row-select').forEach(box => box.addEventListener('change', event => {
      event.stopPropagation();
      if (box.checked) state.selectedRows.add(String(box.dataset.id)); else state.selectedRows.delete(String(box.dataset.id));
      render();
    }));
    bindImportEvents();
    bindApprovalFilters();
  }

  function handleAction(event) {
    const button = event.currentTarget;
    const action = button.dataset.action;
    event.preventDefault();
    event.stopPropagation();
    const handlers = {
      'toggle-sidebar': () => { state.ui.sidebarOpen = !state.ui.sidebarOpen; saveUi(); render(); },
      'close-sidebar': () => { state.ui.sidebarOpen = false; saveUi(); render(); },
      'logout': logout,
      'command': openCommand,
      'toggle-theme': toggleTheme,
      'notifications': showNotifications,
      'reset-demo': resetDemo,
      'create-record': () => openRecordModal('create'),
      'edit-record': () => openRecordModal('edit', button.dataset.id),
      'view-record': () => go(state.route, button.dataset.id),
      'archive-record': () => confirmArchive(button.dataset.id),
      'restore-record': () => restoreRecord(button.dataset.id),
      'approve-record': () => approveRecord(state.route, button.dataset.id),
      'quick-approve': () => approveRecord(button.dataset.route, button.dataset.id),
      'quick-reject': () => rejectRecord(button.dataset.route, button.dataset.id),
      'export-current': () => exportCurrentCsv(),
      'bulk-export': () => exportSelectedCsv(),
      'bulk-archive': () => bulkArchive(),
      'clear-selection': () => { state.selectedRows.clear(); render(); },
      'verify-selected-gst': () => verifySelectedGst(),
      'save-permissions': savePermissions,
      'run-quality-scan': runQualityScan,
      'create-quality-rule': () => toast('Rule builder', 'Rule-builder UI is available as a production API contract in the docs.', 'info'),
      'resolve-quality': () => resolveQualityIssue(button.dataset.id),
      'open-import': () => byId('import-file')?.click(),
      'choose-import': () => byId('import-file')?.click(),
      'download-sample': downloadSampleCsv,
      'save-settings': saveSettings,
      'test-settings': () => testSettings(button.dataset.group),
      'toggle-secret': () => toggleSecret(button),
      'export-approval': exportApprovalQueue
    };
    if (handlers[action]) handlers[action]();
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = 'login-admin.html';
  }

  function toggleTheme() {
    state.ui.theme = state.ui.theme === 'dark' ? 'light' : 'dark';
    saveUi();
    toast('Theme updated', `Switched to ${state.ui.theme} mode.`, 'success');
    render();
  }

  function showNotifications() {
    const pending = pendingApprovalCount();
    openModal({
      title: 'Notifications',
      description: 'Operational and governance alerts',
      size: 'sm',
      body: `<div class="timeline"><div class="timeline-item"><span class="timeline-dot"></span><h4>${pending} approvals pending</h4><p>Master records require maker-checker action.</p></div><div class="timeline-item"><span class="timeline-dot"></span><h4>${openDataIssueCount()} data-quality issues</h4><p>Review GST, duplicate and classification warnings.</p></div><div class="timeline-item"><span class="timeline-dot"></span><h4>Demo integrations are not configured</h4><p>GST, Maps and SMTP settings are intentionally blank.</p></div></div>`,
      foot: `<button class="btn btn-primary" data-modal-nav="approval-queue">Open Approval Queue</button>`
    });
  }

  function resetDemo() {
    openConfirm('Reset entire demo?', 'All local changes will be replaced by the original seeded Tan90 master data.', () => {
      state.db = deepClone(window.TAN90_SEED || {});
      saveDb();
      state.search = '';
      state.selectedRows.clear();
      addAudit('RESET', 'System', 'Demo Database', 'Reset local demo data to the packaged seed.');
      closeModal();
      toast('Demo reset', 'The original Tan90 demo data has been restored.', 'success');
      render();
    });
  }

  function openRecordModal(mode, id = null) {
    const config = registry[state.route];
    if (!config || !config.fields.length) return;
    const record = mode === 'edit' ? (state.db[config.key] || []).find(item => String(item.id) === String(id)) : {};
    if (mode === 'edit' && !record) return;
    const form = `<form id="record-form" class="form-grid">${config.fields.map(field => formField(field, record[field[0]])).join('')}</form>`;
    openModal({
      title: `${mode === 'edit' ? 'Edit' : 'Add'} ${config.singular}`,
      description: mode === 'edit' ? `Update ${record[config.code] || record[config.primary] || 'record'}` : `Create a new governed ${config.singular.toLowerCase()} record.`,
      size: 'lg',
      body: form,
      foot: `<button class="btn btn-ghost" data-modal-close>Cancel</button><button class="btn btn-primary" data-modal-save data-mode="${mode}" data-id="${id || ''}">${mode === 'edit' ? 'Save Changes' : 'Create Record'}</button>`
    });
    const save = qs('[data-modal-save]');
    save.addEventListener('click', () => saveRecord(mode, id));
  }

  function formField(field, value) {
    const [name,label,type,required] = field;
    const req = required ? 'required' : '';
    const requiredMark = required ? '<span style="color:#ff9fa5">*</span>' : '<span class="optional">Optional</span>';
    if (type === 'textarea') return `<label class="field full"><span class="field-label">${escapeHtml(label)} ${requiredMark}</span><textarea name="${name}" ${req}>${escapeHtml(value ?? '')}</textarea></label>`;
    if (type === 'select') {
      const options = resolveFieldOptions(field);
      return `<label class="field"><span class="field-label">${escapeHtml(label)} ${requiredMark}</span><select name="${name}" ${req}><option value="">Select ${escapeHtml(label)}</option>${options.map(option => `<option value="${escapeHtml(option)}" ${String(value ?? '') === String(option) ? 'selected' : ''}>${escapeHtml(titleCase(option))}</option>`).join('')}</select></label>`;
    }
    return `<label class="field"><span class="field-label">${escapeHtml(label)} ${requiredMark}</span><input type="${type || 'text'}" name="${name}" value="${escapeHtml(value ?? '')}" ${req}></label>`;
  }

  function saveRecord(mode, id) {
    const config = registry[state.route];
    const form = byId('record-form');
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form).entries());
    const collection = state.db[config.key] || (state.db[config.key] = []);
    if (mode === 'create') {
      const record = Object.assign({ id: uid(config.icon || 'MD'), status: 'active', createdAt: nowIso(), updatedAt: nowIso() }, data);
      collection.unshift(record);
      addAudit('CREATE', config.title, `${record[config.code] || ''} ${record[config.primary] || ''}`.trim(), `Created new ${config.singular.toLowerCase()} record.`);
      toast(`${config.singular} created`, `${record[config.primary] || record[config.code]} has been saved.`, 'success');
    } else {
      const index = collection.findIndex(item => String(item.id) === String(id));
      if (index < 0) return;
      const before = deepClone(collection[index]);
      collection[index] = Object.assign({}, collection[index], data, { updatedAt: nowIso() });
      addAudit('UPDATE', config.title, `${collection[index][config.code] || ''} ${collection[index][config.primary] || ''}`.trim(), `Updated fields: ${Object.keys(data).filter(key => String(before[key] ?? '') !== String(data[key] ?? '')).join(', ') || 'No value changes'}.`);
      toast(`${config.singular} updated`, 'Changes have been saved and added to audit history.', 'success');
    }
    saveDb();
    closeModal();
    render();
  }

  function confirmArchive(id) {
    const config = registry[state.route];
    const record = (state.db[config.key] || []).find(item => String(item.id) === String(id));
    if (!record) return;
    openConfirm(`Archive ${config.singular}?`, `${record[config.primary] || record[config.code]} will be hidden from active lists but retained for audit.`, () => {
      record.status = 'archived';
      record.updatedAt = nowIso();
      addAudit('ARCHIVE', config.title, record[config.code] || record[config.primary], 'Soft-archived master record.');
      saveDb();
      closeModal();
      toast('Record archived', 'The master record remains available in archived filters.', 'success');
      render();
    });
  }

  function restoreRecord(id) {
    const config = registry[state.route];
    const record = (state.db[config.key] || []).find(item => String(item.id) === String(id));
    if (!record) return;
    record.status = 'active';
    record.updatedAt = nowIso();
    addAudit('RESTORE', config.title, record[config.code] || record[config.primary], 'Restored archived master record.');
    saveDb();
    toast('Record restored', 'The record is active again.', 'success');
    render();
  }

  function approveRecord(route, id) {
    const config = registry[route];
    const record = (state.db[config.key] || []).find(item => String(item.id) === String(id));
    if (!record) return;
    record.approvalStatus = ['approvalWorkflows','roles','numberSeries','slaPolicies','documentRules','notificationTemplates','apiConnections'].includes(config.key) ? 'active' : 'approved';
    record.updatedAt = nowIso();
    addAudit('APPROVE', config.title, record[config.code] || record[config.primary], 'Approved master record through maker-checker action.');
    saveDb();
    toast('Record approved', `${record[config.primary] || record[config.code]} is now approved.`, 'success');
    render();
  }

  function rejectRecord(route, id) {
    const config = registry[route];
    const record = (state.db[config.key] || []).find(item => String(item.id) === String(id));
    if (!record) return;
    openConfirm('Reject this record?', 'The record will remain available with rejected status and full audit evidence.', () => {
      record.approvalStatus = 'rejected';
      record.updatedAt = nowIso();
      addAudit('REJECT', config.title, record[config.code] || record[config.primary], 'Rejected master record through approval queue.');
      saveDb();
      closeModal();
      toast('Record rejected', 'The requester can update and resubmit it.', 'warning');
      render();
    });
  }

  function bulkArchive() {
    const config = registry[state.route];
    if (!config) return;
    openConfirm(`Archive ${state.selectedRows.size} records?`, 'Selected records will be soft-archived and remain auditable.', () => {
      (state.db[config.key] || []).forEach(record => {
        if (state.selectedRows.has(String(record.id))) {
          record.status = 'archived';
          record.updatedAt = nowIso();
        }
      });
      addAudit('BULK_ARCHIVE', config.title, `${state.selectedRows.size} records`, 'Bulk-archived selected master records.');
      state.selectedRows.clear();
      saveDb();
      closeModal();
      toast('Records archived', 'Bulk archive completed.', 'success');
      render();
    });
  }

  function savePermissions() {
    if (!can('settings')) return;
    qsa('[data-role][data-permission]').forEach(input => {
      const role = input.dataset.role;
      const permission = input.dataset.permission;
      state.db.permissions[role][permission] = input.checked;
    });
    saveDb();
    addAudit('UPDATE', 'Permission Matrix', 'Role Permissions', 'Updated role permission matrix.');
    toast('Permissions saved', 'Role capabilities were updated in the demo database.', 'success');
  }

  function runQualityScan() {
    toast('Quality scan started', 'Checking completeness, duplicates and policy conflicts.', 'info');
    setTimeout(() => {
      const issue = {
        id: uid('DQ'), rule: 'DQ-AUTO-COMPLETE', entity: 'Item', record: 'SP-1200-PINK', issue: 'Automated scan reconfirmed HSN approval dependency', severity: 'medium', owner: 'Finance', detectedAt: new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date()), suggestedAction: 'Complete finance approval', approvalStatus: 'open', status: 'active', createdAt: nowIso(), updatedAt: nowIso()
      };
      const exists = (state.db.dataQualityIssues || []).some(item => item.rule === issue.rule && item.record === issue.record);
      if (!exists) state.db.dataQualityIssues.unshift(issue);
      addAudit('SCAN', 'Data Quality', 'All Masters', 'Ran automated local data-quality scan.');
      saveDb();
      toast('Quality scan completed', exists ? 'No new issues were created.' : 'One new review item was detected.', exists ? 'success' : 'warning');
      render();
    }, 800);
  }

  function resolveQualityIssue(id) {
    const issue = (state.db.dataQualityIssues || []).find(item => String(item.id) === String(id));
    if (!issue) return;
    issue.approvalStatus = 'resolved';
    issue.updatedAt = nowIso();
    addAudit('RESOLVE', 'Data Quality', issue.record, `Resolved ${issue.rule}: ${issue.issue}`);
    saveDb();
    toast('Issue resolved', 'The quality issue was closed with audit evidence.', 'success');
    render();
  }

  async function verifySelectedGst() {
    const selected = state.selectedRows.size ? Array.from(state.selectedRows) : [];
    if (!selected.length) {
      toast('Select vendors first', 'Use row checkboxes before running GST verification.', 'warning');
      return;
    }
    const config = state.db.settings?.gst || {};
    const vendors = state.db.vendors.filter(v => selected.includes(String(v.id)));
    if (!config.enabled || !config.apiKey) {
      vendors.forEach(v => { v.gstStatus = 'pending'; v.updatedAt = nowIso(); });
      saveDb();
      toast('GST provider not configured', 'Selected vendors remain pending manual verification. Configure the API under Settings.', 'warning', 5200);
      render();
      return;
    }
    toast('GST verification started', `Verifying ${vendors.length} vendor records.`, 'info');
    for (const vendor of vendors) {
      try {
        const endpoint = config.endpointTemplate.replace('{api_key}', encodeURIComponent(config.apiKey)).replace('{gstin}', encodeURIComponent(vendor.gstin));
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Number(config.timeout || 12) * 1000);
        const response = await fetch(endpoint, { signal: controller.signal });
        clearTimeout(timer);
        vendor.gstStatus = response.ok ? 'verified' : 'failed';
      } catch (error) {
        console.warn('GST verification request failed.', error);
        vendor.gstStatus = 'pending';
      }
      vendor.updatedAt = nowIso();
    }
    addAudit('VERIFY_GST', 'Vendor Master', `${vendors.length} vendors`, 'Ran configured GST verification provider.');
    saveDb();
    toast('GST verification finished', 'Review updated verification badges in Vendor Master.', 'success');
    state.selectedRows.clear();
    render();
  }

  function saveSettings() {
    if (!can('settings')) return;
    const form = byId('settings-form');
    if (!form) return;
    const group = state.settingsTab;
    const values = state.db.settings[group] || (state.db.settings[group] = {});
    qsa('[name]', form).forEach(input => {
      if (input.type === 'checkbox') values[input.name] = input.checked;
      else values[input.name] = input.value;
    });
    saveDb();
    addAudit('UPDATE', 'System Settings', titleCase(group), `Updated ${group} settings. Secret values remain masked in production implementation.`);
    toast('Settings saved', `${titleCase(group)} settings updated.`, 'success');
  }

  function testSettings(group) {
    const messages = {
      gst: 'GST provider test completed in safe demo mode. Configure a valid key to perform a live request.',
      maps: 'Maps keys are stored but external SDK loading is disabled in this offline demo.',
      email: 'SMTP cannot send directly from static JavaScript. Laravel API contract is included in the docs.'
    };
    toast(`${titleCase(group)} test`, messages[group] || 'Configuration test completed.', group === 'email' ? 'warning' : 'info', 5500);
  }

  function toggleSecret(button) {
    const input = button.parentElement.querySelector('input');
    input.type = input.type === 'password' ? 'text' : 'password';
    button.textContent = input.type === 'password' ? 'Show' : 'Hide';
  }

  function bindImportEvents() {
    const drop = byId('import-drop');
    const input = byId('import-file');
    if (!drop || !input) return;
    input.addEventListener('change', () => input.files[0] && previewCsv(input.files[0]));
    ['dragenter','dragover'].forEach(name => drop.addEventListener(name, event => { event.preventDefault(); drop.classList.add('dragover'); }));
    ['dragleave','drop'].forEach(name => drop.addEventListener(name, event => { event.preventDefault(); drop.classList.remove('dragover'); }));
    drop.addEventListener('drop', event => { const file = event.dataTransfer.files[0]; if (file) previewCsv(file); });
  }

  function previewCsv(file) {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast('Invalid file', 'Please choose a CSV file.', 'danger');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(reader.result).slice(0, 20);
      const preview = byId('import-preview');
      if (!rows.length) { preview.innerHTML = emptyState('CSV','No rows found','The selected CSV file appears empty.'); return; }
      const headers = Object.keys(rows[0]);
      preview.innerHTML = `<div class="card"><div class="card-head"><div><h3>${escapeHtml(file.name)}</h3><p>${rows.length} preview rows · ${headers.length} columns</p></div><button class="btn btn-primary" id="confirm-import">Import Preview Rows</button></div><div class="card-body" style="padding:0"><div class="table-wrap" style="border:0;border-radius:0"><table><thead><tr>${headers.map(h=>`<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${headers.map(h=>`<td>${escapeHtml(row[h])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div>`;
      byId('confirm-import').addEventListener('click', () => {
        state.db.dataImports.unshift({ id: uid('IMP'), file: file.name, entity: 'Preview / Unmapped', rows: String(rows.length), valid: String(rows.length), invalid: '0', duplicates: '0', startedBy: state.session.name, startedAt: new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date()), result: 'completed', approvalStatus: 'completed', status: 'active', createdAt: nowIso(), updatedAt: nowIso() });
        addAudit('IMPORT', 'Import Center', file.name, `Imported ${rows.length} preview rows in static demo mode.`);
        saveDb();
        toast('Import completed', `${rows.length} rows were added to import history.`, 'success');
        render();
      });
    };
    reader.readAsText(file);
  }

  function parseCsv(text) {
    const lines = String(text || '').split(/\r?\n/).filter(line => line.trim());
    if (!lines.length) return [];
    const parseLine = line => {
      const cells = [];
      let value = '';
      let quoted = false;
      for (let i=0;i<line.length;i++) {
        const char = line[i];
        if (char === '"' && line[i+1] === '"' && quoted) { value += '"'; i++; }
        else if (char === '"') quoted = !quoted;
        else if (char === ',' && !quoted) { cells.push(value.trim()); value = ''; }
        else value += char;
      }
      cells.push(value.trim());
      return cells;
    };
    const headers = parseLine(lines[0]).map((header,index) => header || `column_${index+1}`);
    return lines.slice(1).map(line => {
      const values = parseLine(line);
      return Object.fromEntries(headers.map((header,index) => [header, values[index] || '']));
    });
  }

  function downloadSampleCsv() {
    const rows = [
      { sku: 'TNRM-DEMO', name: 'Demo Material', category: 'Chemicals', uom: 'KG', hsn: '00000000', qcRequired: 'Yes', approvalStatus: 'draft' },
      { sku: 'TNPK-DEMO', name: 'Demo Packaging', category: 'Packaging Materials - Panels', uom: 'NOS', hsn: '00000000', qcRequired: 'Yes', approvalStatus: 'draft' }
    ];
    downloadCsv('tan90-item-master-sample.csv', rows);
  }

  function exportCurrentCsv() {
    const config = registry[state.route];
    if (!config) return;
    const records = state.db[config.key] || [];
    downloadCsv(`tan90-${state.route}-${new Date().toISOString().slice(0,10)}.csv`, records);
    addAudit('EXPORT', config.title, `${records.length} records`, 'Exported current module to CSV.');
  }

  function exportSelectedCsv() {
    const config = registry[state.route];
    if (!config) return;
    const records = (state.db[config.key] || []).filter(record => state.selectedRows.has(String(record.id)));
    downloadCsv(`tan90-${state.route}-selected.csv`, records);
  }

  function exportApprovalQueue() {
    downloadCsv('tan90-approval-queue.csv', collectApprovalQueue());
  }

  function downloadCsv(filename, rows) {
    if (!rows.length) { toast('Nothing to export', 'No matching records are available.', 'warning'); return; }
    const headers = Array.from(rows.reduce((set,row) => { Object.keys(row).forEach(key => set.add(key)); return set; }, new Set()));
    const escapeCsv = value => `"${String(value ?? '').replace(/"/g,'""')}"`;
    const csv = [headers.map(escapeCsv).join(','), ...rows.map(row => headers.map(header => escapeCsv(typeof row[header] === 'object' ? JSON.stringify(row[header]) : row[header])).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
    toast('Export ready', `${filename} was generated.`, 'success');
  }

  function bindApprovalFilters() {
    const search = qs('[data-filter="approval-search"]');
    const status = qs('[data-filter="approval-status"]');
    if (!search || !status) return;
    const update = () => {
      const term = search.value.toLowerCase();
      const value = status.value;
      const rows = collectApprovalQueue().filter(row => (!term || Object.values(row).some(v => String(v).toLowerCase().includes(term))) && (value === 'all' || row.status === value));
      byId('approval-body').innerHTML = approvalTableRows(rows);
      byId('approval-mobile').innerHTML = approvalMobileRows(rows);
      bindEvents();
    };
    search.addEventListener('input', debounce(update, 200));
    status.addEventListener('change', update);
  }

  function openModal(options) {
    const root = byId('modal-root');
    root.innerHTML = `<div class="modal-backdrop"><section class="modal ${options.size === 'sm' ? 'modal-sm' : options.size === 'lg' ? 'modal-lg' : ''}"><header class="modal-head"><div><h3>${escapeHtml(options.title || 'Dialog')}</h3><p>${escapeHtml(options.description || '')}</p></div><button class="icon-btn" data-modal-close>×</button></header><div class="modal-body">${options.body || ''}</div>${options.foot ? `<footer class="modal-foot">${options.foot}</footer>` : ''}</section></div>`;
    qsa('[data-modal-close]', root).forEach(button => button.addEventListener('click', closeModal));
    qs('.modal-backdrop', root).addEventListener('click', event => { if (event.target === event.currentTarget) closeModal(); });
    qsa('[data-modal-nav]', root).forEach(button => button.addEventListener('click', () => { closeModal(); go(button.dataset.modalNav); }));
  }

  function closeModal() {
    byId('modal-root').innerHTML = '';
  }

  function openConfirm(title, description, confirm) {
    openModal({
      title,
      description,
      size: 'sm',
      body: `<div style="padding:4px 0;color:var(--muted)">This action will be written to the audit trail.</div>`,
      foot: `<button class="btn btn-ghost" data-modal-close>Cancel</button><button class="btn btn-danger" id="confirm-action">Confirm</button>`
    });
    byId('confirm-action').addEventListener('click', confirm);
  }

  function openCommand() {
    if (state.commandOpen) return;
    state.commandOpen = true;
    const items = NAV_GROUPS.flatMap(group => group.items.map(item => ({ route: item[0], icon: item[1], label: item[2], group: group.title }))).filter(item => item.route !== 'settings' || can('settings'));
    const root = byId('modal-root');
    root.innerHTML = `<div class="command-backdrop"><section class="command"><input id="command-input" placeholder="Search pages or actions…" autofocus><div class="command-results" id="command-results">${commandRows(items)}</div></section></div>`;
    const input = byId('command-input');
    input.focus();
    input.addEventListener('input', () => {
      const term = input.value.toLowerCase();
      byId('command-results').innerHTML = commandRows(items.filter(item => `${item.label} ${item.group}`.toLowerCase().includes(term)));
      bindCommandRows();
    });
    qs('.command-backdrop').addEventListener('click', event => { if (event.target === event.currentTarget) closeCommand(); });
    bindCommandRows();
  }

  function commandRows(items) {
    return items.map(item => `<button class="command-item" data-command-route="${item.route}"><span class="nav-icon">${item.icon}</span><span><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.group)}</span></span></button>`).join('') || `<div style="padding:24px;text-align:center;color:var(--muted)">No matching page</div>`;
  }

  function bindCommandRows() {
    qsa('[data-command-route]').forEach(button => button.addEventListener('click', () => { const route = button.dataset.commandRoute; closeCommand(); go(route); }));
  }

  function closeCommand() {
    state.commandOpen = false;
    byId('modal-root').innerHTML = '';
  }

  function debounce(fn, wait) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this,args), wait);
    };
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('service-worker.js').catch(error => console.warn('Service worker registration failed.', error));
    }
  }

  window.addEventListener('hashchange', render);
  window.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openCommand(); }
    if (event.key === 'Escape') { if (state.commandOpen) closeCommand(); else closeModal(); }
  });

  window.Tan90Demo = {
    version: APP_VERSION,
    state,
    reset: resetDemo,
    exportDb: () => deepClone(state.db),
    importDb: data => { state.db = deepClone(data); saveDb(); render(); }
  };

  if (!localStorage.getItem(SESSION_KEY)) localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
  registerServiceWorker();
  render();
})();
