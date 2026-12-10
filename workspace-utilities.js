window.WorkspaceUtilities = {
  mount(page, name, client, storeId) {
    if (name === 'research') {
      page.innerHTML = '<h1>Research</h1><div class="utility-panel"><h2>Product research</h2><p>Research tools will appear here when available.</p></div>';
      return () => {};
    }
    page.innerHTML = '<header><h1>Messages</h1><button type="button" class="utility-refresh">Refresh</button></header><div class="message-layout"><nav aria-label="Message folders"></nav><div class="utility-panel message-list"></div><article class="utility-panel message-thread"></article></div><p role="status" class="message-status"></p>';
    const folders = [
      ['Inbox from members','FROM_MEMBERS','ACTIVE'],
      ['Unread from members','FROM_MEMBERS','UNREAD'],
      ['From eBay','FROM_EBAY','ACTIVE'],
      ['Unread from eBay','FROM_EBAY','UNREAD'],
      ['Sent','FROM_MEMBERS','ALL'],
      ['Deleted',null,'DELETED'],
      ['Archive',null,'ARCHIVED']
    ];
    const nav = page.querySelector('nav');
    const list = page.querySelector('.message-list');
    const thread = page.querySelector('.message-thread');
    const status = page.querySelector('.message-status');
    let folder = folders[0], generation = 0, threadGeneration = 0, disposed = false;
    const make = (tag, value) => {
      const node = document.createElement(tag);
      node.textContent = value;
      return node;
    };
    const button = (label, click) => {
      const node = make('button',label);
      node.type = 'button';
      node.onclick = click;
      return node;
    };
    async function request(action, fields) {
      const {data,error} = await client.functions.invoke('ebay-messages',{body:{action,store_id:storeId,...fields}});
      if (error) {
        const detail = await error.context?.json?.().catch(() => null);
        throw Error(detail?.error || error.message);
      }
      if (data?.error) throw Error(data.error);
      return data;
    }
    async function open(row, type, seller, offset = 0) {
      const version = ++threadGeneration;
      thread.replaceChildren(make('p','Loading conversation...'));
      try {
        const data = await request('message_thread',{id:row.conversationId,type,offset});
        if (disposed || version !== threadGeneration) return;
        thread.replaceChildren(make('h2',data.conversationTitle || row.conversationTitle || 'Conversation'));
        const messages = (data.messages || []).slice().sort((a,b) => Date.parse(a.createdDate)-Date.parse(b.createdDate));
        for (const message of messages) {
          if (folder[0] === 'Sent' && message.senderUsername !== seller) continue;
          const item = make('section','');
          item.append(make('strong',message.senderUsername || 'eBay'),make('p',message.messageBody || ''),make('small',new Date(message.createdDate).toLocaleString()));
          for (const media of message.messageMedia || []) {
            if (!String(media.mediaUrl || '').toLowerCase().startsWith('https://')) continue;
            const link = make('a',media.mediaName || 'Attachment');
            link.href = media.mediaUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            item.append(link);
          }
          thread.append(item);
        }
        if (offset) thread.append(button('Previous messages',() => open(row,type,seller,offset-25)));
        if (data.next) thread.append(button('More messages',() => open(row,type,seller,offset+25)));
        if (type !== 'FROM_MEMBERS' || ['DELETED','ARCHIVED'].includes(data.conversationStatus)) return;
        const form = make('form','');
        const label = make('label','Reply to customer');
        const input = document.createElement('textarea');
        input.required = true;
        input.maxLength = 2000;
        label.append(input);
        const send = make('button','Send reply');
        const feedback = make('p','');
        feedback.setAttribute('role','status');
        form.append(label,send,feedback);
        thread.append(form);
        form.onsubmit = async event => {
          event.preventDefault();
          if (send.disabled || !input.value.trim()) return;
          input.readOnly = send.disabled = true;
          try {
            await request('message_reply',{id:row.conversationId,type,text:input.value});
            if (!disposed && version === threadGeneration) {
              status.textContent = 'Reply sent through eBay.';
              await open(row,type,seller);
            }
          } catch (error) {
            feedback.textContent = error.message;
            input.readOnly = send.disabled = false;
          }
        };
      } catch (error) {
        if (!disposed && version === threadGeneration) thread.replaceChildren(make('p',error.message));
      }
    }
    async function load(offset = 0) {
      const version = ++generation;
      ++threadGeneration;
      const [label,type,filter] = folder;
      nav.querySelectorAll('button').forEach(node => node.setAttribute('aria-pressed',String(node.textContent === label)));
      status.textContent = 'Loading eBay messages...';
      list.replaceChildren();
      thread.replaceChildren(make('p','Select a conversation.'));
      try {
        const types = type ? [type] : ['FROM_MEMBERS','FROM_EBAY'];
        const pages = await Promise.all(types.map(async source => ({
          source, data:await request('message_list',{type:source,status:filter,offset})
        })));
        if (disposed || version !== generation) return;
        const rows = pages.flatMap(({source,data}) => (data.conversations || [])
          .filter(row => label !== 'Sent' || row.latestMessage?.senderUsername === data.seller)
          .map(row => ({row,source,seller:data.seller})))
          .sort((a,b) => Date.parse(b.row.latestMessage?.createdDate || b.row.createdDate)-Date.parse(a.row.latestMessage?.createdDate || a.row.createdDate));
        for (const {row,source,seller} of rows) {
          const title = row.conversationTitle || row.latestMessage?.subject || row.latestMessage?.senderUsername || 'Conversation';
          const entry = button(title,() => open(row,source,seller));
          if (row.unreadCount) entry.append(make('strong',' ('+row.unreadCount+' unread)'));
          entry.append(make('small',row.latestMessage?.messageBody || ''));
          list.append(entry);
        }
        if (!rows.length) list.append(make('p','No conversations on this page.'));
        if (offset) list.append(button('Previous page',() => load(offset-25)));
        if (pages.some(({data}) => data.next)) list.append(button('Next page',() => load(offset+25)));
        status.textContent = 'Updated from eBay at '+new Date().toLocaleTimeString();
      } catch (error) {
        if (!disposed && version === generation) status.textContent = error.message;
      }
    }
    for (const entry of folders) nav.append(button(entry[0],() => { folder = entry; load(); }));
    page.querySelector('.utility-refresh').onclick = () => load();
    load();
    return () => { disposed = true; };
  }
};
