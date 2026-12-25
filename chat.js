// Reads YouTube live chat from the streamer panel, with the streamer's own free API key.
// One read costs 5 of the 10,000 free units a day, so a read every 12 seconds covers about 6.5 hours.
const videoId = s => (String(s || '').match(/(?:v=|\/live\/|youtu\.be\/|\/shorts\/|\/video\/)([\w-]{11})/) || String(s || '').match(/^([\w-]{11})$/) || [])[1] || '';

const chat = {
  on: false, status: 'Off', timer: 0, seen: 0,
  async start(key, video, stream, onBatch, onStatus) {
    this.stop();
    const run = this.run = {};
    this.on = true;
    const say = t => { this.status = t; onStatus(); };
    const stopWith = t => { this.on = false; say(t); };
    const get = async (path, q) => {
      const res = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams({ ...q, key }));
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { const e = new Error(data.error?.message || 'YouTube did not answer'); e.reason = data.error?.errors?.[0]?.reason || ''; e.status = res.status; throw e; }
      return data;
    };
    say('Connecting to YouTube chat');
    let chatId, page = '', fails = 0;
    const loop = async () => {
      if (this.run !== run) return;
      let wait = 12000;
      try {
        if (!chatId) {
          const v = await get('videos', { part: 'liveStreamingDetails', id: video });
          chatId = v.items?.[0]?.liveStreamingDetails?.activeLiveChatId;
          if (!chatId) return stopWith('This video has no live chat right now. Check the link, or wait until the stream starts.');
        }
        const r = await get('liveChat/messages', { liveChatId: chatId, part: 'snippet,authorDetails', maxResults: 2000, ...(page && { pageToken: page }) });
        if (this.run !== run) return;
        const events = (r.items || []).filter(m => m.authorDetails && !m.authorDetails.isChatOwner && m.snippet.type !== 'messageDeletedEvent')
          .map(m => ({ id: m.authorDetails.channelId, name: m.authorDetails.displayName, text: (m.snippet.displayMessage || '').slice(0, 60), at: m.snippet.publishedAt }));
        if (events.length) await onBatch(stream, events);
        page = r.nextPageToken; fails = 0;            // moves on only after the batch is saved
        this.seen += events.length;
        say(`Reading chat, ${this.seen} messages so far`);
        if (r.offlineAt) return stopWith('The stream ended, so chat reading stopped.');
        wait = Math.max(wait, r.pollingIntervalMillis || 0);
      } catch (e) {
        if (this.run !== run) return;
        if (/quota/i.test(e.reason)) return stopWith('The free YouTube limit for today is used up. It resets in the early afternoon, India time. Use the code until then.');
        if (e.reason === 'liveChatEnded') return stopWith('The live chat has ended.');
        if (e.status === 400 || e.status === 403) return stopWith('YouTube refused the key: ' + e.message.replace(/<[^>]+>/g, ''));
        if (++fails > 8) return stopWith('Chat reading stopped: ' + e.message);
        wait = 12000 * fails;
        say('Lost the connection, trying again');
      }
      this.timer = setTimeout(loop, wait);
    };
    loop();
  },
  stop() { this.run = null; this.on = false; this.status = 'Off'; this.seen = 0; clearTimeout(this.timer); }
};
