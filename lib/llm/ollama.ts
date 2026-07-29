/**
 * lib/llm/ollama.ts
 * Native Ollama provider implementation.
 */

import { LLMProvider, GenerateOptions, GenerateResult, LLMMessage } from './provider';
export type { LLMMessage };


const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

export class OllamaProvider implements LLMProvider {
  async generate<T>(options: GenerateOptions): Promise<GenerateResult<T>> {
    const t0 = Date.now();
    let { systemPrompt, messages, schema, temperature = 0.1 } = options;

    if (process.env.DEMO_REPLAY === 'true') {
      const mockResult = this.getReplayMock<T>(systemPrompt, messages);
      let parsed: T | undefined;
      if (schema && mockResult) {
        try { parsed = schema.parse(mockResult); } catch { /* ok */ }
      }
      return {
        text: JSON.stringify(mockResult ?? {}),
        parsed: parsed ?? (mockResult as unknown as T),
        promptTokens: 150,
        completionTokens: 80,
        latencyMs: Date.now() - t0 + 50,
      };
    }

    const payloadMessages = [
      { role: 'system', content: systemPrompt },
      ...messages.map(m => ({ role: m.role, content: m.content })),
    ];


    let result = await this.callApi(payloadMessages, temperature);
    let parsed: T | undefined;

    if (schema) {
      try {
        const json = JSON.parse(result.message.content);
        parsed = schema.parse(json);
      } catch (err) {
        // Retry logic: Append error message and retry once
        const errorMsg = err instanceof Error ? err.message : String(err);
        payloadMessages.push({ role: 'assistant', content: result.message.content });
        payloadMessages.push({
          role: 'user',
          content: `Your previous output failed JSON validation. Please correct it and output ONLY valid JSON matching the schema. Error: ${errorMsg}`,
        });

        result = await this.callApi(payloadMessages, temperature);
        try {
          const json = JSON.parse(result.message.content);
          parsed = schema.parse(json);
        } catch (retryErr) {
          throw new Error('Ollama failed to produce valid JSON after retry.');
        }
      }
    }

    const latencyMs = Date.now() - t0;
    return {
      text: result.message.content,
      parsed,
      promptTokens: result.prompt_eval_count,
      completionTokens: result.eval_count,
      latencyMs,
    };
  }

  private async callApi(messages: any[], temperature: number) {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages,
        stream: false,
        format: 'json',
        options: {
          temperature,
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      if (response.status === 404 && text.includes('not found')) {
        throw new Error(`Model '${OLLAMA_MODEL}' not installed. Open your terminal and run: ollama pull ${OLLAMA_MODEL}`);
      }
      throw new Error(`Ollama API error (${response.status}): ${text}`);
    }

    return response.json();
  }

  private getReplayMock<T>(systemPrompt: string, messages: any[]): any {
    const promptText = (systemPrompt + ' ' + JSON.stringify(messages)).toLowerCase();

    if (promptText.includes('contradiction detector') || promptText.includes('contradiction')) {
      const isContradiction = promptText.includes('pichle 4 din') || promptText.includes('3 din');
      return {
        verified: !isContradiction,
        contradictions: isContradiction ? [{
          claim_a: 'kal se bukhar',
          claim_b: '4 din se daane',
          description: 'Timeline contradiction: fever since yesterday vs rash for 4 days',
        }] : [],
        cross_examination_questions: [],
        confidence_adjustment: 0,
        escalate_to_human: isContradiction,
      };
    }

    if (promptText.includes('triage assistant') || promptText.includes('fever-family') || promptText.includes('symptom interview')) {
      const questionCount = (messages.filter(m => m.role === 'assistant').length);
      
      // If we haven't asked enough questions (e.g. less than 2), output 'ask' to mock symptom interview
      if (questionCount < 1 && !promptText.includes('seene') && !promptText.includes('chest')) {
        return {
          type: 'ask',
          question: 'Do you have any other symptoms like joint pain or vomiting?',
          question_hindi: 'क्या आपको जोड़ों में दर्द या उल्टी जैसे कोई अन्य लक्षण हैं?',
        };
      }

      return {
        type: 'assess',
        urgency: promptText.includes('seene') || promptText.includes('chest') ? 'urgent' : 'moderate',
        condition_hypothesis: 'consistent with Dengue — requires clinical confirmation',
        confidence: 0.95,
        red_flags: promptText.includes('seene') ? ['Chest Pain'] : ['Fever'],
        question_count: questionCount,
      };
    }


    // Followup agent default mock
    return {
      case_summary: 'Replayed transcript · demo mode — Male patient presenting with fever and symptoms.',
      patient_closing_message: 'Your case has been recorded. Please follow up with your local PHC.',
      patient_closing_message_hindi: 'मामला दर्ज कर लिया गया है। कृपया नजदीकी प्राथमिक स्वास्थ्य केंद्र पर जाएं।',
      callback_hours: 48,
      follow_up_actions: ['Visit PHC', 'Take prescribed medications', 'Stay hydrated'],
      chief_complaint: 'Fever and body ache',
      chief_complaint_hi: 'बुखार और बदन दर्द',
    };
  }
}

