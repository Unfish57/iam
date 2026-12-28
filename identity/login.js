const form = document.querySelector('form');
const send = document.querySelector('#send');
const msg = document.querySelector('#message');
const code = document.querySelector('#code');
const challenge = document.querySelector('#uuid');
document.querySelector('#username').oninput = () => {
  challenge.value = '';
};
send.onclick = async () => {
  if (!form.username.reportValidity() || !form.password.reportValidity()) return;
  send.disabled = true;
  msg.textContent = '';
  try {
    const response = await fetch(location.pathname + '/otp', {
      method: 'POST',
      body: new URLSearchParams({ username: form.username.value, password: form.password.value }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.message);
    challenge.value = result.uuid;
    msg.textContent = '验证码已发送，本机模拟码 123456';
    code.focus();
  } catch (e) {
    msg.textContent = e.message;
  } finally {
    send.disabled = false;
  }
};
form.onsubmit = (e) => {
  if (!challenge.value) {
    e.preventDefault();
    msg.textContent = '请先获取验证码。';
  }
};
