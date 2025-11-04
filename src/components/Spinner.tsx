import { Component } from "solid-js";

interface SpinnerProps {
  size?: number;
  color?: string;
  class?: string;
  label?: string;
}

const Spinner: Component<SpinnerProps> = (props) => {
  const size = props.size || 32;
  const color = props.color || "var(--spinner-color, #4caf50)";

  return (
    <div class={`spinner-wrapper ${props.class || ""}`}>
      <div
        class="spinner"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          "border-top-color": color,
        }}
      ></div>
      {props.label && <div class="spinner-label">{props.label}</div>}
    </div>
  );
};

export default Spinner;
