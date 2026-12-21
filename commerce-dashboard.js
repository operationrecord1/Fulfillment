(function(){'use strict';
window.CommerceDashboard={mount(container){
container.classList.add('commerce-dashboard');
container.innerHTML='<header class="cd-header"><h1>Dashboard</h1></header><section class="cd-start" aria-label="Dashboard setup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg><h2>Your store dashboard</h2><p>Order activity, listings and store insights will be added here.</p></section>';
return ()=>{};
}};
})();
