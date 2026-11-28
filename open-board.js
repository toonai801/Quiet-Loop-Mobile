// Update an installed offline copy before navigating into its cached app shell.
async function openBoard() {
  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"});
      await registration.update();
      const worker = registration.installing || registration.waiting;
      if (worker && worker.state !== "activated" && worker.state !== "redundant") {
        await new Promise(resolve => {
          const finish = () => {
            clearTimeout(timeout);
            worker.removeEventListener("statechange", check);
            resolve();
          };
          const check = () => {
            if (["activated","redundant"].includes(worker.state)) finish();
          };
          const timeout = setTimeout(finish, 15000);
          worker.addEventListener("statechange", check);
          check();
        });
      }
    } catch { /* The installed board can still open offline. */ }
  }
  location.replace(location.pathname.endsWith("/beats.html") ? "./index.html#beats" : "./index.html");
}
openBoard();
