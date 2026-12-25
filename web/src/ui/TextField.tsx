import { useId } from 'react';

interface TextFieldProps {
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

export function countLetters(text: string) {
  return [...segmenter.segment(text.trim().normalize('NFC'))].length;
}

/** 글자 수는 서버와 똑같이 센다. 한글 입력이 끊기지 않게 입력 자체는 막지 않는다. */
export function TextField(props: TextFieldProps) {
  const { label, max, value, onChange, placeholder } = props;
  const id = useId();
  const count = countLetters(value);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="count" data-over={count > max}>
        {count}/{max}
      </span>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
