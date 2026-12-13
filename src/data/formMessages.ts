// The surrounding browser can be English even when the app is Chinese.
export function installChineseValidation() {
  type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  function isControl(x: EventTarget | null): x is Control {
    return (
      x instanceof HTMLInputElement ||
      x instanceof HTMLSelectElement ||
      x instanceof HTMLTextAreaElement
    );
  }
  document.addEventListener(
    'invalid',
    (event) => {
      const el = event.target;
      if (!isControl(el)) return;
      el.setCustomValidity('');
      const v = el.validity;
      const text = v.valueMissing
        ? '请填写这一项。'
        : v.rangeOverflow && el instanceof HTMLInputElement
          ? '请输入不大于 ' + el.max + ' 的值。'
          : v.rangeUnderflow && el instanceof HTMLInputElement
            ? '请输入不小于 ' + el.min + ' 的值。'
            : v.stepMismatch && el instanceof HTMLInputElement
              ? '请按 ' + el.step + ' 的间隔填写。'
              : v.badInput
                ? '请填写有效的数值或时间。'
                : '请检查这一项的格式。';
      el.setCustomValidity(text);
    },
    true,
  );
  for (const name of ['input', 'change'])
    document.addEventListener(
      name,
      (event) => {
        if (isControl(event.target)) event.target.setCustomValidity('');
      },
      true,
    );
}
