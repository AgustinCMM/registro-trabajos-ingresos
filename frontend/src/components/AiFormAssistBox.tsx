import type React from 'react';
import { useState } from 'react';
import {
  parseFormWithAiService,
  type AiFormTarget,
  type ParsedFormFields,
} from '../services/ai.service';
import { UiIcon } from './UiIcon';

interface AiFormAssistBoxProps<T extends ParsedFormFields> {
  target: AiFormTarget;
  placeholder: string;
  disabled?: boolean;
  onApplyFields: (fields: T) => void;
}

// Componente reutilizable para autocompletar un formulario a partir de texto plano
export function AiFormAssistBox<T extends ParsedFormFields>({
  target,
  placeholder,
  disabled = false,
  onApplyFields,
}: AiFormAssistBoxProps<T>) {
  const [promptText, setPromptText] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFillWithAi() {
    const cleanText = promptText.trim();
    if (!cleanText) {
      setError('Escribe una breve descripción antes de usar el asistente.');
      return;
    }

    setLoading(true);
    setError(null);
    setStatusMessage(null);

    try {
      const fields = await parseFormWithAiService<T>(target, cleanText);
      onApplyFields(fields);
      setStatusMessage('Campos completados. Revisa los datos antes de guardar.');
    } catch (assistError) {
      setError(assistError instanceof Error ? assistError.message : 'Error al consultar el asistente.');
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      void handleFillWithAi();
    }
  }

  return (
    <div className="form-field ai-assist-box">
      <div className="ai-assist-heading">
        <div className="ai-assist-title">
          <UiIcon name="sparkles" />
          <strong>Asistente con IA</strong>
          <span className="ai-assist-badge">Autocompletado</span>
        </div>
        <span className="ai-assist-mode">Texto plano</span>
      </div>
      <textarea
        className="form-input"
        rows={2}
        value={promptText}
        onChange={(event) => setPromptText(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled || loading}
      />
      <div className="ai-assist-actions">
        <button
          type="button"
          className="button button-primary"
          onClick={() => void handleFillWithAi()}
          disabled={disabled || loading}
        >
          <UiIcon name="sparkles" />{loading ? 'Interpretando…' : 'Completar con IA'}
        </button>
        <span className="ai-assist-hint"><UiIcon name="info" /> Rellena los campos automáticamente</span>
      </div>
      {statusMessage && <p className="feedback feedback-success" role="status">{statusMessage}</p>}
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
    </div>
  );
}
