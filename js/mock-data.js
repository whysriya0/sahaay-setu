/**
 * @fileoverview Sahaay-Setu Mock Data — single source of truth.
 * Backend will conform to these types in P2.
 *
 * @typedef {'urgent'|'moderate'|'routine'} Urgency
 * @typedef {'triage'|'verification'|'routing'|'followup'} AgentType
 *
 * @typedef {Object} ConversationTurn
 * @property {'ai'|'patient'} role
 * @property {string} hindi    - Primary text (Devanagari for patient, Roman Hindi for AI)
 * @property {string} english  - Subtitle translation
 * @property {number} delay    - ms from call-start when this turn renders
 *
 * @typedef {Object} AgentEvent
 * @property {string}    ts             - Display timestamp e.g. "0:04"
 * @property {AgentType} agent
 * @property {string}    action         - One-line description
 * @property {string|null} detail       - Expandable detail (mono text)
 * @property {number}    delay          - ms from call-start
 * @property {boolean}   [isContradiction]
 * @property {boolean}   [isPHC]        - Triggers PHC card render after event
 *
 * @typedef {Object} StockItem
 * @property {string} name
 * @property {string} status
 *
 * @typedef {Object} PHC
 * @property {string}      name
 * @property {string}      distance
 * @property {string}      ward
 * @property {StockItem[]} stock
 *
 * @typedef {Object} TraceLine
 * @property {string}  text
 * @property {boolean} [isFlag]
 *
 * @typedef {Object} Case
 * @property {string}    id
 * @property {string}    patientName
 * @property {string}    village
 * @property {string}    district
 * @property {number}    age
 * @property {Urgency}   urgency
 * @property {string}    chiefComplaint
 * @property {string}    chiefComplaintHi
 * @property {string}    phcName
 * @property {string}    phcDistance
 * @property {number}    callbackHours
 * @property {boolean}   flagged
 * @property {string}    [flagReason]
 * @property {string}    caseSummary
 * @property {string}    symptoms
 * @property {string}    duration
 * @property {string}    callTime
 * @property {TraceLine[]} traceExcerpt
 */

/* ── Live Triage — Scripted Conversation ──────────────────────────────────── */
/** @type {ConversationTurn[]} */
const CONVERSATION_TURNS = [
  {
    role: 'ai',
    hindi: 'नमस्ते, मैं सहाय-सेतु से बोल रही हूँ। आपने मिस्ड कॉल दी थी — मैं आपकी सेवा में हाज़िर हूँ। कृपया अपनी तकलीफ़ बताएँ।',
    english: 'Hello, I\'m calling from Sahaay-Setu. You gave a missed call — I\'m here to help. Please tell me your problem.',
    delay: 900,
  },
  {
    role: 'patient',
    hindi: 'हाँ जी, मुझे दो दिन से बुखार है। सिर में भी बहुत दर्द है।',
    english: 'Yes, I have had fever for two days. I also have a severe headache.',
    delay: 5000,
  },
  {
    role: 'ai',
    hindi: 'समझ गई। क्या बुखार बहुत तेज़ है? थर्मामीटर से देखा क्या?',
    english: 'I understand. Is the fever very high? Have you checked with a thermometer?',
    delay: 8000,
  },
  {
    role: 'patient',
    hindi: 'हाँ, कल मापा था — 102 से ऊपर था। बदन में भी बहुत दर्द है, कमज़ोरी लग रही है।',
    english: 'Yes, checked yesterday — it was above 102°F. I also have severe body aches and feel very weak.',
    delay: 11500,
  },
  {
    role: 'ai',
    hindi: 'ठीक है। क्या आपके हाथों या पैरों पर कोई लाल धब्बे या दाने हैं?',
    english: 'Alright. Do you have any red spots or rashes on your hands or legs?',
    delay: 14500,
  },
  {
    role: 'patient',
    hindi: 'हाँ जी — दोनों हाथों पर लाल-लाल दाने हैं। ये तो चार दिन से हैं।',
    english: 'Yes — there are red rashes on both hands. These have been here for four days now.',
    delay: 18000,
  },
  {
    role: 'ai',
    hindi: 'आपने अभी बताया कि बुखार दो दिन से है, लेकिन दाने चार दिन से हैं। क्या बुखार भी चार दिन से है? ज़रा फिर से बताइए।',
    english: 'You said fever started two days ago, but rashes four days ago. Has the fever also been four days? Please confirm.',
    delay: 21500,
  },
  {
    role: 'patient',
    hindi: 'माफ़ करें — हाँ, बुखार और दाने दोनों चार दिन से हैं। पहले कम था इसलिए ध्यान नहीं दिया।',
    english: 'Sorry — yes, both fever and rashes have been there for four days. It was mild at first so I didn\'t notice.',
    delay: 26000,
  },
];

/* ── Live Triage — Agent Event Stream ────────────────────────────────────── */
/** @type {AgentEvent[]} */
const AGENT_EVENTS = [
  {
    ts: '0:01',
    agent: 'triage',
    action: 'Call initiated — patient connected',
    detail: 'Caller: +91-98765-43210  |  Lang: hi-IN  |  Protocol: fever-v3',
    delay: 900,
  },
  {
    ts: '0:05',
    agent: 'triage',
    action: 'Chief complaint captured: fever + headache',
    detail: 'Confidence: 0.96  |  ICD-10 candidates: R50.9, R51',
    delay: 5600,
  },
  {
    ts: '0:09',
    agent: 'triage',
    action: 'Symptom enrichment: fever_duration = "2 days" (patient claim #1)',
    detail: 'Temp: >102°F  |  Body ache: yes  |  Weakness: yes  |  Awaiting verification',
    delay: 12200,
  },
  {
    ts: '0:13',
    agent: 'triage',
    action: 'Rash on bilateral hands — dengue protocol triggered',
    detail: 'Rash onset: "4 days" (patient claim)  |  Flag: dengue-petechiae-possible',
    delay: 18800,
  },
  {
    ts: '0:15',
    agent: 'verification',
    action: 'Cross-examining symptom timeline…',
    detail: 'fever_duration="2d"  vs  rash_onset="4d" — logically inconsistent for dengue onset pattern',
    delay: 20200,
  },
  {
    ts: '0:17',
    agent: 'verification',
    action: '⚑  CONTRADICTION DETECTED — re-prompting patient',
    detail: 'Claim A: "fever since 2 days"  |  Claim B: "rashes since 4 days"\nDengue petechiae precede systemic fever — timeline mismatch exceeds threshold',
    delay: 21200,
    isContradiction: true,
  },
  {
    ts: '0:25',
    agent: 'verification',
    action: 'Contradiction resolved — confirmed fever_duration = 4 days',
    detail: 'Updated: fever_days=4, rash_days=4  |  Patient explains: "was mild initially"  |  Confidence: 0.91',
    delay: 26800,
  },
  {
    ts: '0:27',
    agent: 'routing',
    action: 'PHC database query initiated',
    detail: 'Coords: 26.1158°N 85.3915°E  |  Radius: 10km  |  Needs: paracetamol, dengue-ns1-kit',
    delay: 27800,
  },
  {
    ts: '0:30',
    agent: 'routing',
    action: 'Match found → PHC Muzaffarpur Urban  (score: 0.97)',
    detail: null,
    delay: 30000,
    isPHC: true,
  },
  {
    ts: '0:34',
    agent: 'followup',
    action: 'ASHA callback scheduled — Ward 12 health worker',
    detail: 'Window: 14:30–15:00 IST  |  Priority: HIGH  |  Case ID: SS-2024-0892',
    delay: 33000,
  },
];

/** @type {PHC} */
const PHC_RESULT = {
  name: 'PHC Muzaffarpur Urban',
  distance: '2.3 km',
  ward: 'Ward 7, Muzaffarpur',
  stock: [
    { name: 'Paracetamol 500mg',     status: '✓  In Stock' },
    { name: 'Dengue NS1 Rapid Kit',  status: '✓  Available' },
    { name: 'ORS Sachets',           status: '✓  In Stock' },
    { name: 'CBC Test (Lab)',         status: '✓  Open today' },
  ],
};

/* ── ASHA Dashboard — Mock Cases ─────────────────────────────────────────── */
/** @type {Case[]} */
const MOCK_CASES = [
  {
    id: 'SS-2024-0892',
    patientName: 'Priya Singh',
    village: 'Motipur',
    district: 'Muzaffarpur',
    age: 28,
    urgency: 'urgent',
    chiefComplaint: 'High fever 4 days + petechial rash on arms — dengue suspect',
    chiefComplaintHi: '4 दिन से तेज़ बुखार, हाथों पर दाने — डेंगू संभव',
    phcName: 'PHC Motipur',
    phcDistance: '1.9 km',
    callbackHours: 4,
    flagged: false,
    caseSummary: 'Female, 28. Fever >102°F for 4 days, bilateral petechial rash, body ache, weakness. Dengue NS1 kit recommended. Advised CBC at PHC. No prior medical history.',
    symptoms: 'Fever >102°F, bilateral arm rash, severe body ache, weakness, headache',
    duration: '4 days',
    callTime: '09:14 IST',
    traceExcerpt: [
      { text: '0:01  [Triage]     Chief complaint: fever + rash' },
      { text: '0:08  [Triage]     Rash pattern → dengue protocol' },
      { text: '0:12  [Verification]  Timeline consistent ✓' },
      { text: '0:16  [Routing]    PHC Motipur — NS1 kit available' },
      { text: '0:19  [Follow-up]  ASHA callback: 13:00 IST' },
    ],
  },
  {
    id: 'SS-2024-0891',
    patientName: 'Sunita Devi',
    village: 'Gaighat',
    district: 'Muzaffarpur',
    age: 34,
    urgency: 'urgent',
    chiefComplaint: 'Chest pain + difficulty breathing since this morning',
    chiefComplaintHi: 'सीने में दर्द, साँस लेने में तकलीफ़ — सुबह से',
    phcName: 'PHC Muzaffarpur Urban',
    phcDistance: '2.1 km',
    callbackHours: 1,
    flagged: true,
    flagReason: 'Contradiction: said "since this morning" then "3 days on and off" — verification re-asked, history unclear',
    caseSummary: 'Female, 34. Chest pain (7/10), breathlessness on exertion. Timeline conflict in patient statement — requires human review before routing. No cardiac history declared.',
    symptoms: 'Chest pain 7/10, breathlessness on exertion, mild sweating',
    duration: 'Unclear — needs human review',
    callTime: '08:47 IST',
    traceExcerpt: [
      { text: '0:02  [Triage]     Chief complaint: chest pain' },
      { text: '0:09  [Verification]  CONTRADICTION detected', isFlag: true },
      { text: '0:11  [Verification]  "this morning" vs "3 days" — re-prompted', isFlag: true },
      { text: '0:16  [Verification]  Unresolved — flagged for human review', isFlag: true },
      { text: '0:19  [Follow-up]  ASHA escalation: immediate' },
    ],
  },
  {
    id: 'SS-2024-0889',
    patientName: 'Mohammed Arif',
    village: 'Sakra',
    district: 'Muzaffarpur',
    age: 23,
    urgency: 'moderate',
    chiefComplaint: 'High fever + severe joint pain + headache — 5 days',
    chiefComplaintHi: '5 दिन से तेज़ बुखार, जोड़ों में दर्द, सिरदर्द',
    phcName: 'PHC Sakra',
    phcDistance: '3.4 km',
    callbackHours: 8,
    flagged: false,
    caseSummary: 'Male, 23. Fever 100–102°F for 5 days, severe bilateral joint pain (knees, wrists), headache. Chikungunya or dengue differential. No rash reported. Paracetamol prescribed, follow-up CBC ordered.',
    symptoms: 'Fever 100–102°F, bilateral joint pain, headache, mild fatigue',
    duration: '5 days',
    callTime: '10:02 IST',
    traceExcerpt: [
      { text: '0:02  [Triage]     Chief complaint: fever + joint pain' },
      { text: '0:07  [Triage]     Dengue/chikungunya differential flagged' },
      { text: '0:13  [Verification]  Timeline consistent ✓' },
      { text: '0:17  [Routing]    PHC Sakra — paracetamol in stock' },
      { text: '0:21  [Follow-up]  ASHA callback: 18:00 IST' },
    ],
  },
  {
    id: 'SS-2024-0888',
    patientName: 'Meena Kumari',
    village: 'Bochahan',
    district: 'Muzaffarpur',
    age: 25,
    urgency: 'moderate',
    chiefComplaint: 'Pregnancy 7 months — reduced fetal movement since yesterday',
    chiefComplaintHi: '7 माह की गर्भवती — कल से बच्चे की हलचल कम',
    phcName: 'PHC Bochahan',
    phcDistance: '4.1 km',
    callbackHours: 6,
    flagged: false,
    caseSummary: 'Female, 25, G1P0, 7 months pregnant. Reduced fetal movement for ~24 hours. No fever, no bleeding, no pain. Referred to PHC Bochahan for NST/fetal monitoring. ASHA accompanying patient.',
    symptoms: 'Reduced fetal movement ~24h, no pain, no bleeding, no fever',
    duration: 'Since yesterday',
    callTime: '11:30 IST',
    traceExcerpt: [
      { text: '0:01  [Triage]     OB protocol activated' },
      { text: '0:05  [Triage]     G1P0, 7 months — fetal movement query' },
      { text: '0:09  [Verification]  History consistent ✓' },
      { text: '0:14  [Routing]    PHC Bochahan — NST available today' },
      { text: '0:18  [Follow-up]  ASHA escort arranged' },
    ],
  },
  {
    id: 'SS-2024-0886',
    patientName: 'Ramu Prasad',
    village: 'Kanti',
    district: 'Muzaffarpur',
    age: 57,
    urgency: 'moderate',
    chiefComplaint: 'Persistent cough 3 weeks + significant weight loss',
    chiefComplaintHi: '3 हफ्ते से खाँसी, वज़न घट रहा है',
    phcName: 'PHC Kanti',
    phcDistance: '5.2 km',
    callbackHours: 24,
    flagged: true,
    flagReason: 'Inconsistent smoking history: initially denied, then admitted 20+ years. TB screening urgency reclassified.',
    caseSummary: 'Male, 57. Productive cough 3 weeks, haemoptysis not confirmed, 4kg weight loss (self-reported). Smoking history discrepancy noted. TB screening recommended. Flagged for human review to confirm urgency level.',
    symptoms: 'Productive cough 3+ weeks, unexplained weight loss ~4kg, night sweats, fatigue',
    duration: '3 weeks',
    callTime: '07:55 IST',
    traceExcerpt: [
      { text: '0:02  [Triage]     Chief complaint: chronic cough + weight loss' },
      { text: '0:08  [Verification]  CONTRADICTION: smoking history inconsistent', isFlag: true },
      { text: '0:13  [Verification]  Re-asked: 20+ yr smoking confirmed', isFlag: true },
      { text: '0:17  [Routing]    PHC Kanti — TB screening available Tue/Thu' },
      { text: '0:21  [Follow-up]  Flagged for ASHA human review', isFlag: true },
    ],
  },
  {
    id: 'SS-2024-0884',
    patientName: 'Lakshmi Sharma',
    village: 'Aurai',
    district: 'Muzaffarpur',
    age: 41,
    urgency: 'routine',
    chiefComplaint: 'Vomiting + loose motions 2 days, mild dehydration',
    chiefComplaintHi: '2 दिन से उल्टी और दस्त, हल्की कमज़ोरी',
    phcName: 'PHC Aurai',
    phcDistance: '2.8 km',
    callbackHours: 12,
    flagged: false,
    caseSummary: 'Female, 41. Acute gastroenteritis, 2 days. 4–5 vomiting episodes, 6–8 loose stools/day, mild dehydration signs. ORS prescribed. Advised PHC visit if no improvement in 24h.',
    symptoms: 'Vomiting 4–5×/day, loose stools 6–8×/day, mild dehydration, low-grade fever',
    duration: '2 days',
    callTime: '12:15 IST',
    traceExcerpt: [
      { text: '0:02  [Triage]     GI protocol activated' },
      { text: '0:06  [Triage]     Dehydration grade: mild' },
      { text: '0:10  [Verification]  History consistent ✓' },
      { text: '0:13  [Routing]    PHC Aurai — ORS in stock' },
      { text: '0:16  [Follow-up]  ASHA callback: tomorrow 09:00' },
    ],
  },
  {
    id: 'SS-2024-0882',
    patientName: 'Birju Yadav',
    village: 'Sahebganj',
    district: 'Muzaffarpur',
    age: 62,
    urgency: 'routine',
    chiefComplaint: 'Bilateral knee and lower back joint pain, stiffness',
    chiefComplaintHi: 'घुटनों और कमर में दर्द, सुबह अकड़न',
    phcName: 'PHC Sahebganj',
    phcDistance: '6.3 km',
    callbackHours: 43,
    flagged: false,
    caseSummary: 'Male, 62. Chronic bilateral knee pain + lumbar stiffness, worse in mornings. Osteoarthritis likely. No acute injury, no fever, no neurological symptoms. Referred for physiotherapy assessment at PHC.',
    symptoms: 'Bilateral knee pain, lumbar stiffness, morning stiffness >30 min, no fever',
    duration: 'Chronic, worsening past 2 weeks',
    callTime: '14:40 IST',
    traceExcerpt: [
      { text: '0:01  [Triage]     MSK protocol activated' },
      { text: '0:06  [Triage]     OA pattern — chronic, no red flags' },
      { text: '0:11  [Verification]  Timeline consistent ✓' },
      { text: '0:14  [Routing]    PHC Sahebganj — physio Mon/Wed/Fri' },
      { text: '0:17  [Follow-up]  Callback in 43h' },
    ],
  },
  {
    id: 'SS-2024-0879',
    patientName: 'Kavita Devi',
    village: 'Muzaffarpur Urban',
    district: 'Muzaffarpur',
    age: 29,
    urgency: 'routine',
    chiefComplaint: 'Stomach pain + nausea + missed menstrual period',
    chiefComplaintHi: 'पेट में दर्द, मतली, माहवारी नहीं आई',
    phcName: 'PHC Muzaffarpur Urban',
    phcDistance: '1.2 km',
    callbackHours: 18,
    flagged: false,
    caseSummary: 'Female, 29. Mild lower abdominal pain, nausea, 6-week missed period. Pregnancy test recommended before further evaluation. No bleeding, no fever. Referred to PHC Muzaffarpur Urban for UPT.',
    symptoms: 'Lower abdominal pain (mild), nausea, 6-week amenorrhoea',
    duration: '6 weeks (amenorrhoea)',
    callTime: '15:22 IST',
    traceExcerpt: [
      { text: '0:01  [Triage]     Reproductive health protocol' },
      { text: '0:05  [Triage]     Amenorrhoea 6w — UPT recommended' },
      { text: '0:09  [Verification]  History consistent ✓' },
      { text: '0:13  [Routing]    PHC Muzaffarpur Urban — UPT available' },
      { text: '0:16  [Follow-up]  ASHA callback: 18:00 IST' },
    ],
  },
];
