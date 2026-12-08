const params = new URLSearchParams(location.search);
const chinese = (params.get('lang') ?? navigator.language).toLowerCase().startsWith('zh');
const theme = params.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
document.documentElement.lang = chinese ? 'zh-CN' : 'en';

const words = chinese ? {
  title: 'Antigravity 用量', subtitle: '查看本机 Antigravity CLI 当前账号的订阅额度。',
  refresh: '刷新用量', loading: '正在查询…', empty: '官方 CLI 暂未返回可显示的额度。',
  initial: '点击「刷新用量」读取当前额度。', updated: '上次查询', reset: '重置时间', noReset: '暂无重置时间',
  weekly: '每周额度', '5h': '5 小时额度', remaining: (value) => `剩余 ${value}`,
  helpTitle: '登录或切换 Google 账号',
  errors: {
    missing_cli: '找不到 Antigravity CLI。请先安装官方 CLI，重新打开 Magpie 后再试。',
    old_cli: '请将官方 Antigravity CLI 更新到 1.5.22 或更高版本。',
    unknown_version: '无法确认 Antigravity CLI 版本。请运行 agy --version 检查安装。',
    sign_in: '请先在官方 Antigravity CLI 登录 Google 账号。',
    api_key: '该命令不提供 Gemini API 密钥用量。请到 Google AI Studio 查询。',
    access_denied: 'Antigravity 拒绝了此账号的查询，请在官方客户端查看详细状态。',
    timeout: '查询超时，请稍后再试。',
    bad_output: '无法识别 CLI 返回的额度，请在终端运行 agy usage 确认当前状态。',
    cli_failed: '查询失败。请在终端运行 agy usage 查看官方提示。',
    too_soon: '请稍候几秒再刷新。',
    connection: '无法连接本机用量服务，请重新打开插件页面。',
  },
} : {
  title: 'Antigravity Quota', subtitle: 'Subscription quota for the account active in your local Antigravity CLI.',
  refresh: 'Refresh quota', loading: 'Checking quota…', empty: 'The official CLI returned no quota to display.',
  initial: 'Select Refresh quota to read your current limits.', updated: 'Last checked', reset: 'Resets', noReset: 'Reset time unavailable',
  weekly: 'Weekly limit', '5h': '5-hour limit', remaining: (value) => `${value} remaining`,
  helpTitle: 'Sign in or switch Google accounts',
  errors: {
    missing_cli: 'Install the official Antigravity CLI, then reopen Magpie.',
    old_cli: 'Update the official Antigravity CLI to 1.5.22 or later.',
    unknown_version: 'Could not identify the CLI version. Run agy --version to check the installation.',
    sign_in: 'Sign in with Google in the official Antigravity CLI first.',
    api_key: 'To see Gemini API key usage, open Google AI Studio.',
    access_denied: 'Antigravity declined this account’s query. Open the official client for details.',
    timeout: 'The quota check timed out. Try again shortly.',
    bad_output: 'The quota format was unexpected. Run agy usage in a terminal to check your account.',
    cli_failed: 'The quota check failed. Run agy usage in a terminal for details.',
    too_soon: 'Wait a few seconds before refreshing.',
    connection: 'Could not reach the local quota service. Reopen this plugin page.',
  },
};

const byId = (id) => document.getElementById(id);
const refresh = byId('refresh');
const status = byId('status');
const groups = byId('groups');
const token = document.querySelector('meta[name="quota-token"]').content;
const date = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' });
const number = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 2 });
document.title = words.title;
byId('title').textContent = words.title;
byId('subtitle').textContent = words.subtitle;
byId('help-title').textContent = words.helpTitle;
refresh.textContent = words.refresh;
status.textContent = words.initial;
if (!chinese) {
  // Fixed help text. Values from the CLI are always inserted as text.
  byId('help-guide').innerHTML = 'Run <code>agy</code> in a terminal and follow Google’s sign-in prompts. Use <code>/logout</code> and <code>/login</code> inside the CLI to switch accounts. Then return here and refresh.';
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function quotaCard(group) {
  const card = element('article', 'quota-card');
  card.append(element('h2', '', chinese && group.name === 'Gemini Models' ? 'Gemini 模型' : group.name));
  for (const window of group.windows) {
    const title = Object.hasOwn(words, window.window) && ['weekly', '5h'].includes(window.window)
      ? words[window.window] : window.name;
    const value = window.percent === null ? number.format(window.count) : `${number.format(window.percent)}%`;
    const row = element('div', 'window');
    const description = element('div', 'window-label');
    description.append(element('span', '', title), element('span', 'remaining', words.remaining(value)));
    row.append(description);
    if (window.percent !== null) {
      const bar = document.createElement('progress');
      bar.max = 100;
      bar.value = window.percent;
      bar.setAttribute('aria-label', `${title} · ${words.remaining(value)}`);
      row.append(bar);
    }
    row.append(element('div', 'reset', window.resetAt ? `${words.reset} · ${date.format(new Date(window.resetAt))}` : words.noReset));
    card.append(row);
  }
  return card;
}

function reportError(code) {
  status.dataset.error = '';
  status.textContent = words.errors[code] || words.errors.cli_failed;
  if (code === 'sign_in') byId('help').open = true;
}

refresh.addEventListener('click', async () => {
  refresh.disabled = true;
  delete status.dataset.error;
  status.textContent = words.loading;
  groups.replaceChildren();
  groups.hidden = true;
  try {
    const response = await fetch('refresh', {
      method: 'POST', headers: { 'X-Quota-Token': token },
    });
    const result = await response.json();
    if (!response.ok) return reportError(result.error);
    groups.replaceChildren(...result.groups.map(quotaCard));
    groups.hidden = !result.groups.length;
    status.textContent = groups.hidden ? words.empty : `${words.updated} · ${date.format(new Date(result.checkedAt))}`;
  } catch {
    reportError('connection');
  } finally {
    refresh.disabled = false;
  }
});
