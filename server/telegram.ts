import { store } from './store';

export async function sendTelegramNotification(text: string): Promise<{ sent: boolean; reason?: string }> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID ?? '').trim();

  if (!token || !chatId) {
    return { sent: false, reason: 'Telegram bot credentials are not configured on the server.' };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      store.mutate((db) => {
        db.counters.log += 1;
        db.automationLogs.unshift({
          id: db.counters.log,
          workflowName: 'Telegram Notifier',
          eventType: 'notification_error',
          status: 'error',
          articleId: null,
          message: `Telegram API returned ${response.status}: ${errText.slice(0, 140)}`,
          createdAt: new Date().toISOString(),
        });
      });
      return { sent: false, reason: `HTTP ${response.status}` };
    }

    return { sent: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { sent: false, reason: msg };
  }
}
