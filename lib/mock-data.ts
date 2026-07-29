import type { ConversationTurn, AgentEvent, PHC } from './types';

export const CONVERSATION_TURNS: ConversationTurn[] = [
  { role: 'ai', hindi: 'नमस्ते, मैं सहाय-सेतु से बोल रही हूँ। क्या मैं जान सकती हूँ आपको क्या तकलीफ है?', english: 'Hello, I am calling from Sahaay-Setu. May I know what is troubling you?', delay: 500 },
  { role: 'patient', hindi: 'मुझे कल से बहुत तेज़ बुखार है और पूरे शरीर में दर्द हो रहा है।', english: 'I have had high fever since yesterday and my whole body aches.', delay: 4000 },
  { role: 'ai', hindi: 'बुखार के साथ क्या आपको कोई अन्य लक्षण जैसे चकत्ते, उल्टी या ठंड लगना महसूस हो रहा है?', english: 'Along with the fever, are you experiencing any other symptoms like rashes, vomiting, or chills?', delay: 10000 },
  { role: 'patient', hindi: 'हाँ, मेरे हाथों पर लाल दाने भी निकल आये हैं पिछले 4 दिन से।', english: 'Yes, I also have red rashes on my hands for the last 4 days.', delay: 16000 },
  { role: 'ai', hindi: 'माफ़ कीजिये, आपने पहले कहा कि बुखार कल से है, और अब कह रहे हैं कि दाने 4 दिन से हैं। क्या बुखार भी 4 दिन से ही है?', english: 'Excuse me, you mentioned earlier that the fever started yesterday, but now you say the rashes have been there for 4 days. Has the fever also been present for 4 days?', delay: 23000 },
  { role: 'patient', hindi: 'हाँ, असल में बुखार भी 4 दिन से ही है।', english: 'Yes, actually the fever has been there for 4 days too.', delay: 29000 },
  { role: 'ai', hindi: 'धन्यवाद, मैंने आपकी जानकारी दर्ज़ कर ली है। आपको नज़दीकी स्वास्थ्य केंद्र से जल्द ही दवा मिल जाएगी।', english: 'Thank you, I have recorded your information. You will get medicine from the nearest health center soon.', delay: 35000 }
];

export const AGENT_EVENTS: AgentEvent[] = [
  { ts: '0:01', agent: 'triage', action: 'Processing patient message...', detail: null, delay: 6000 },
  { ts: '0:03', agent: 'triage', action: 'Question 1/6 generated', detail: '143ms · ~120 tokens', delay: 9000 },
  { ts: '0:08', agent: 'triage', action: 'Processing patient message...', detail: null, delay: 18000 },
  { ts: '0:10', agent: 'triage', action: 'Assessment complete — urgency: urgent', detail: 'Consistent with Dengue — requires clinical confirmation\nConfidence: 0.85 · 420ms · ~180 tokens', delay: 19500 },
  { ts: '0:11', agent: 'verification', action: 'Cross-examining symptom timeline...', detail: null, delay: 20500 },
  { ts: '0:13', agent: 'verification', action: '⚑  CONTRADICTION — Timeline inconsistency', detail: 'Claim A: "fever since yesterday"\nClaim B: "rashes for 4 days" → re-prompting', isContradiction: true, delay: 22000 },
  { ts: '0:14', agent: 'verification', action: 'Waiting for patient re-answer...', detail: '310ms · ~200 tokens', delay: 22500 },
  { ts: '0:22', agent: 'verification', action: 'Cross-examining symptom timeline...', detail: null, delay: 31000 },
  { ts: '0:24', agent: 'verification', action: 'Timeline verified ✓', detail: '300ms · ~210 tokens', delay: 32500 },
  { ts: '0:24', agent: 'routing', action: 'Searching PHC database...', detail: 'Village: Gaighat', delay: 33000 },
  { ts: '0:25', agent: 'routing', action: 'Match found → PHC Gaighat', detail: 'Distance: 2.1 km · Nearest PHC with required stock. Urgency: urgent. · 12ms', isPHC: true, delay: 33500 },
  { ts: '0:25', agent: 'followup', action: 'Generating case card + closing message...', detail: null, delay: 34000 },
  { ts: '0:27', agent: 'followup', action: 'ASHA callback scheduled in 12h', detail: 'Case saved · 650ms · ~150 tokens', delay: 34500 }
];

export const PHC_RESULT: PHC = {
  name: 'PHC Gaighat',
  distance: '2.1 km',
  ward: 'Gaighat, Muzaffarpur',
  stock: [
    { name: 'Paracetamol 500mg', status: '✓  In Stock' },
    { name: 'ORS Sachets', status: '✓  In Stock' },
    { name: 'Dengue NS1 Rapid Kit', status: '✓  In Stock' }
  ]
};
