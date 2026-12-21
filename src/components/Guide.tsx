import { useState } from 'react';
import { classify, answer, type Topic, type Context } from '../engine/guide.ts';
import './Guide.css';
export default function Guide(props: Context) {
  const [question, setQuestion] = useState('');
  const [topic, setTopic] = useState<Topic>('summary');
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) setQuestion('');
      }}
      className="guide"
    >
      <summary>
        Ask FrameLab <span>Explain results or try a change</span>
      </summary>
      <div className="guideBody">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setTopic(classify(question.trim()));
            setQuestion('');
          }}
        >
          <input
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Ask about your frame"
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Where is bending highest?"
          />
          <button className="primary-button" disabled={!question.trim()}>
            Ask
          </button>
        </form>
        <div className="guideChoices">
          {(
            [
              ['summary', 'Explain results'],
              ['ideas', 'Double inertia'],
              ['reactions', 'Reactions'],
              ['compare', 'Compare'],
              ['issue', 'Troubleshoot'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={key === topic}
              onClick={() => {
                setQuestion('');
                setTopic(key);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="guideReply" role="status">
          <strong>
            {topic === 'unknown'
              ? 'Help'
              : topic === 'ideas'
                ? 'Stiffness trial'
                : topic.charAt(0).toUpperCase() + topic.slice(1)}{' '}
            · {props.model.name}
          </strong>
          <div>{answer(topic, props)}</div>
          {topic !== 'issue' && props.result?.warnings.map((w) => <div key={w}>{w}</div>)}
        </div>
        <small>
          FrameLab matches questions locally without saving them. Results follow your current model.
          Learning only, no design checks.
        </small>
      </div>
    </details>
  );
}
