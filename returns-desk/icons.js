'use strict';
const icon=(()=>{
  const p={
    external:'<path d="M14 4h6v6M20 4 10 14M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    cases:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 11c5 2 13 2 18 0M12 11v3"/>',
    search:'<circle cx="10" cy="10" r="6.8"/><path d="m15.5 15.5 5 5"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
    close:'<path d="M6 6l12 12M6 18 18 6"/>',
    check:'<path d="m4.5 12 5 5 10-10"/>',
    preview:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    reset:'<path d="M3.5 4.5v5h5M4 9a8.6 8.6 0 1 1-.2 5"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2.5"/><path d="M15 5V4a1.5 1.5 0 0 0-1.5-1.5h-9A1.5 1.5 0 0 0 3 4v10a2 2 0 0 0 2 2h.5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cal:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7 3v4m10-4v4M3 10h18M7.5 14h2m4 0h2m-8 3h2"/>',
    tag:'<path d="m12 3 9 9a1.6 1.6 0 0 1 0 2.3L14 21a1.6 1.6 0 0 1-2.3 0L3 12V4.5A1.5 1.5 0 0 1 4.5 3z"/><circle cx="7.9" cy="7.9" r="1.35"/>',
    label:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 8h6M7 12v4m3-4v4m4-4v4m3-4v4"/>',
    chat:'<path d="M20.5 11.4c0 4.7-4 8.3-9 8.3a10 10 0 0 1-4.2-1L3 20l1.3-4.4a8 8 0 0 1-1.2-4.2c0-4.6 3.8-8.3 8.6-8.3s8.8 3.7 8.8 8.3Z"/><path d="M8 10h7.5M8 13.5h5"/>',
    refund:'<path d="M4 9a8.6 8.6 0 1 1-.1 6M3.4 4.3V9h4.8M14.6 8.7a5.7 5.7 0 0 0-2.7-.7c-3.4 0-3.5 3.5-.2 3.9 3.9.5 4 4.1.2 4.1a6 6 0 0 1-3-.9M12 6.5V8m0 8v1.5"/>',
    box:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v3"/>',
    truck:'<path d="M4.5 17H2V6a1 1 0 0 1 1-1h11v12H9M14 9h4l4 5v3h-2m-6 0h2M14 14h8"/><circle cx="6.7" cy="17.5" r="2.2"/><circle cx="18" cy="17.5" r="2.2"/>',
    receipt:'<path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM8.5 7.5h7m-7 3.5h7m-7 3.5H12"/>',
    return:'<path d="m8 4-5 5 5 5M3 9h11a5.5 5.5 0 0 1 0 11H9"/>',
    swap:'<path d="m16 3 5 5-5 5m5-5H6a3 3 0 0 0-3 3m5 10-5-5 5-5m-5 5h15a3 3 0 0 0 3-3"/>',
    order:'<path d="M6 7h12l2 14H4zM9 9V6a3 3 0 0 1 6 0v3"/>',
    note:'<path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9M8 15l1-4L18 2l4 4-9 9-5 1z"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/>',
    photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9.5" r="2"/><path d="m6 20 10-10 5 5"/>',
    location:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.6"/>',
    alert:'<path d="m10.3 4.5-8 14A1.8 1.8 0 0 0 4 21h16a1.8 1.8 0 0 0 1.7-2.5l-8-14a2 2 0 0 0-3.4 0ZM12 10v4m0 3v.1"/>',
    file:'<path d="M14 3H5v18h14V8l-5-5Zm0 0v6h5M8 13h8m-8 4h6"/>',
    play:'<circle cx="12" cy="12" r="9"/><path d="M10 8.5 15 12l-5 3.5Z"/>',
    pause:'<circle cx="12" cy="12" r="9"/><path d="M10 9v6m4-6v6"/>',
    hold:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
    checkCircle:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    user:'<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.5-3.6 3-5.5 7.5-5.5s7 1.9 7.5 5.5"/>'
  };
  return (key,size=18)=>`<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${p[key]||p.info}</svg>`;
})();
