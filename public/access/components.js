export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const logo = () => '<a class="brand" href="#dashboard" aria-label="ORBIT Retail"><span class="orbit-mark" aria-hidden="true">◎</span><strong>ORBIT<small> RETAIL</small></strong></a>';
export const field = (name, label, type = 'text', extra = '') => `<div class="field"><label for="${name}">${label} <span class="required">*</span></label><div class="input-wrap"><input id="${name}" name="${name}" type="${type}" required ${extra}>${type === 'password' ? `<button class="reveal" type="button" aria-label="Hiện mật khẩu" aria-pressed="false" data-reveal="${name}">◉</button>` : ''}</div><span class="field-error" id="${name}-error"></span></div>`;
export const tile = (label, value, note, dark = false) => `<article class="tile ${dark ? 'dark' : ''}"><span>${label}</span><strong>${escape(value)}</strong><small>${note}</small></article>`;
export function bindPasswordButtons(root) {
  root.querySelectorAll('[data-reveal]').forEach(button => button.onclick = () => {
    const input = root.querySelector(`#${button.dataset.reveal}`);
    const visible = input.type === 'password'; input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'); button.setAttribute('aria-pressed', String(visible));
  });
}
export function validateForm(form) {
  let first;
  for (const input of form.querySelectorAll('input, select')) {
    let message = '';
    if (!input.value.trim()) message = 'Vui lòng điền trường bắt buộc.';
    else if (input.validity.typeMismatch) message = 'Vui lòng nhập email hợp lệ.';
    else if (input.maxLength > 0 && input.value.length > input.maxLength) message = `Tối đa ${input.maxLength} ký tự.`;
    if (input.name === 'password' && new TextEncoder().encode(input.value).length > 1024) message = 'Mật khẩu vượt quá giới hạn 1024 byte.';
    if (input.name === 'confirmPassword' && input.value !== form.elements.password.value) message = 'Mật khẩu xác nhận không khớp.';
    input.setAttribute('aria-invalid', String(Boolean(message))); input.setAttribute('aria-describedby', `${input.id}-error`);
    form.querySelector(`#${input.id}-error`).textContent = message;
    if (message && !first) first = input;
  }
  first?.focus(); return !first;
}
