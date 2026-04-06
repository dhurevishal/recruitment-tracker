const pkg = require('node-sqlite3-wasm');
const { Database } = pkg;
const { initDb, DB_PATH } = require('./db');

let attempts = 0;
const tryRun = () => {
  attempts++;
  try {
    const instance = new Database(DB_PATH);
    const db = initDb(instance);
    runSeed(db);
  } catch (e) {
    if (attempts < 40) return setTimeout(tryRun, 50);
    console.error('Failed to init DB:', e.message);
    process.exit(1);
  }
};

function runSeed(db) {
  console.log('🌱  Seeding database...');

  db.exec(`
    DELETE FROM activity_log;
    DELETE FROM applications;
    DELETE FROM jobs;
    DELETE FROM candidates;
  `);

  // ── Candidates ──────────────────────────────────────────────
  const insC = db.prepare(`
    INSERT INTO candidates (name,email,phone,resume_url,current_company,experience,notes)
    VALUES (?,?,?,?,?,?,?)
  `);
  const candidates = [
    ['Arjun Sharma',   'arjun.sharma@gmail.com',  '+91 98765 43210', 'https://drive.google.com/resume/arjun',  'Infosys',    4, 'Strong React background, looking for senior roles'],
    ['Priya Mehta',    'priya.mehta@outlook.com',  '+91 87654 32109', 'https://drive.google.com/resume/priya',  'TCS',        6, 'Data analytics expert, Python & SQL proficient'],
    ['Rohan Desai',    'rohan.desai@gmail.com',    '+91 76543 21098', '',                                        'Wipro',      2, 'Fresh talent, eager learner'],
    ['Sneha Kulkarni', 'sneha.k@yahoo.com',        '+91 65432 10987', 'https://drive.google.com/resume/sneha',  'HCL',        8, 'Project manager with PMP certification'],
    ['Vikram Nair',    'vikram.nair@gmail.com',    '+91 54321 09876', 'https://linkedin.com/in/vikramnair',     'Accenture',  5, 'Full stack developer, Node + React'],
    ['Ananya Bose',    'ananya.bose@gmail.com',    '+91 43210 98765', 'https://drive.google.com/resume/ananya', 'Freelancer', 3, 'UI/UX + frontend, Figma expert'],
    ['Rahul Gupta',    'rahul.gupta@hotmail.com',  '+91 32109 87654', '',                                        'Cognizant',  7, 'DevOps engineer, AWS certified'],
    ['Meera Patel',    'meera.patel@gmail.com',    '+91 21098 76543', 'https://drive.google.com/resume/meera',  'Freshworks', 4, 'Business analyst, strong communication'],
  ];
  const cIds = candidates.map(c => insC.run(c).lastInsertRowid);

  // ── Jobs ─────────────────────────────────────────────────────
  const insJ = db.prepare(`INSERT INTO jobs (title,client_name,status) VALUES (?,?,?)`);
  const jobs = [
    ['Senior Data Analyst',  'Wisecor',   'Open'],
    ['React Developer',      'Sceniuz',   'Open'],
    ['ML Engineer',          'DataLumin', 'Open'],
    ['Product Manager',      'Diagonal',  'Open'],
    ['DevOps Engineer',      'Wisecor',   'Open'],
    ['Business Analyst',     'Sceniuz',   'Closed'],
    ['Frontend Developer',   'DataLumin', 'Open'],
    ['Data Scientist',       'Diagonal',  'Open'],
  ];
  const jIds = jobs.map(j => insJ.run(j).lastInsertRowid);

  // ── Applications ─────────────────────────────────────────────
  const insA = db.prepare(`INSERT INTO applications (candidate_id,job_id,stage) VALUES (?,?,?)`);
  const apps = [
    [cIds[0], jIds[0], 'Interview 2'],
    [cIds[1], jIds[0], 'Offer'],
    [cIds[2], jIds[1], 'Applied'],
    [cIds[3], jIds[3], 'Hired'],
    [cIds[4], jIds[1], 'Interview 1'],
    [cIds[5], jIds[6], 'Screening'],
    [cIds[6], jIds[4], 'Interview 1'],
    [cIds[7], jIds[5], 'Rejected'],
    [cIds[0], jIds[2], 'Screening'],
    [cIds[1], jIds[7], 'Applied'],
    [cIds[4], jIds[2], 'Interview 2'],
    [cIds[6], jIds[7], 'Hired'],
  ];
  const aIds = apps.map(a => insA.run(a).lastInsertRowid);

  // ── Activity Logs ─────────────────────────────────────────────
  const insL = db.prepare(`INSERT INTO activity_log (application_id,note) VALUES (?,?)`);
  const logs = [
    [aIds[0],  'Candidate responded positively. Strong React & Python skills noted.'],
    [aIds[0],  'Second interview scheduled with Wisecor technical panel.'],
    [aIds[1],  'Offer letter sent. Package: ₹18 LPA. Awaiting acceptance.'],
    [aIds[3],  'Candidate accepted offer. Joining date: 1st next month.'],
    [aIds[4],  'First interview cleared. Good communication skills observed.'],
    [aIds[6],  'Technical test sent. AWS scenario questions included.'],
    [aIds[7],  'Rejected after final round. Better match found internally.'],
    [aIds[10], 'Strong candidate. Cleared coding round with 90% score.'],
    [aIds[11], 'Offer accepted. ₹22 LPA. Start date confirmed.'],
  ];
  logs.forEach(l => insL.run(l));

  console.log(`✅  Seeded:
  · ${cIds.length} candidates
  · ${jIds.length} jobs  (Wisecor, Sceniuz, DataLumin, Diagonal)
  · ${aIds.length} applications
  · ${logs.length} activity logs\n🎉  Database ready!\n`);
}

tryRun();
