/*
 * KhoPhim - frontend
 * 1) Dán URL Web App Apps Script vào API_URL bên dưới.
 * 2) Ứng dụng dùng JSONP để đọc và form-urlencoded/no-cors để ghi.
 */
const API_URL = "https://script.google.com/macros/s/AKfycbyTF6jCicbIYTYu2hkMTHhNIzDTaKJr0COmTwK0gnmmbfvZNC6KryRun3MGYho1prd0/exec";
const $ = (id) => document.getElementById(id);
let movies = [];
let currentDetailId = null;
let toastTimer;

function showToast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function setSync(text, online = false) {
  $("syncText").textContent = text;
  $("syncText").parentElement.classList.toggle("online", online);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}
function apiReady() {
  if (!API_URL.startsWith("https://script.google.com/")) {
    showToast("Bạn cần cấu hình API_URL trong file app.js trước.");
    return false;
  }
  return true;
}
function jsonp(action) {
  return new Promise((resolve, reject) => {
    const callback = "kp_cb_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const script = document.createElement("script");
    const timeout = setTimeout(() => { cleanup(); reject(new Error("Hết thời gian chờ máy chủ")); }, 15000);
    function cleanup() { clearTimeout(timeout); delete window[callback]; script.remove(); }
    window[callback] = (data) => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error("Không thể kết nối Google Sheets")); };
    script.src = `${API_URL}?action=${encodeURIComponent(action)}&callback=${callback}&_=${Date.now()}`;
    document.body.appendChild(script);
  });
}
async function sendWrite(payload) {
  if (!apiReady()) throw new Error("Chưa cấu hình máy chủ");
  // no-cors tránh preflight; phản hồi bị trình duyệt ẩn, nên xác minh bằng lần đọc dữ liệu kế tiếp.
  await fetch(API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"},
    body: "payload=" + encodeURIComponent(JSON.stringify(payload))
  });
}
async function loadMovies(silent = false) {
  if (!apiReady()) { render(); setSync("Chưa cấu hình"); return; }
  if (!silent) setSync("Đang đồng bộ...");
  try {
    const result = await jsonp("list");
    if (!result || result.ok !== true) throw new Error(result?.error || "Dữ liệu không hợp lệ");
    movies = (result.movies || []).map(movie => ({...movie, episodes: movie.episodes || []}));
    render();
    setSync("Đã đồng bộ", true);
  } catch (error) {
    setSync("Lỗi kết nối");
    if (!silent) showToast(error.message + ". Kiểm tra quyền triển khai Apps Script.");
  }
}
function render() {
  const keyword = $("searchInput").value.trim().toLocaleLowerCase("vi");
  const source = $("sourceFilter").value;
  const filtered = movies.filter(movie =>
    String(movie.title).toLocaleLowerCase("vi").includes(keyword) &&
    (source === "all" || movie.source === source)
  );
  $("totalMovies").textContent = movies.length;
  $("totalEpisodes").textContent = movies.reduce((sum, m) => sum + (m.episodes || []).length, 0);
  $("totalSources").textContent = new Set(movies.map(m => m.source)).size;
  $("resultCount").textContent = `${filtered.length} phim`;
  $("movieGrid").innerHTML = filtered.map(movieCard).join("");
  $("emptyState").hidden = movies.length !== 0;
  $("noResults").hidden = movies.length === 0 || filtered.length !== 0;
  $("movieGrid").hidden = movies.length === 0 || filtered.length === 0;
}
function movieCard(movie) {
  const poster = safeUrl(movie.poster);
  const count = (movie.episodes || []).length;
  return `<article class="movie-card">
    <div class="poster-wrap">${poster ? `<img src="${escapeHtml(poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.remove();this.parentElement.insertAdjacentHTML('afterbegin','<div class=&quot;poster-placeholder&quot;>▶</div>')">` : `<div class="poster-placeholder">▶</div>`}
      <span class="source-pill">${escapeHtml(movie.source)}</span>
    </div>
    <div class="card-body"><h3 class="card-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</h3>
      <div class="card-meta"><span>${count} tập đã lưu</span><span>${escapeHtml(movie.updatedAt || "")}</span></div>
      <div class="card-actions"><button class="watch-btn" data-action="detail" data-id="${escapeHtml(movie.id)}">Xem tập phim</button><button class="detail-btn" data-action="edit" data-id="${escapeHtml(movie.id)}">Sửa</button><button class="detail-btn" title="Xóa phim" data-action="delete" data-id="${escapeHtml(movie.id)}">×</button></div>
    </div></article>`;
}
function openModal(id) { $(id).hidden = false; document.body.style.overflow = "hidden"; }
function closeModal(id) {
  $(id).hidden = true;
  if (![...document.querySelectorAll(".modal-backdrop")].some(el => !el.hidden)) document.body.style.overflow = "";
}
function findMovie(id) { return movies.find(m => m.id === id); }
function openMovieForm(movie = null) {
  $("movieForm").reset();
  $("movieId").value = movie?.id || "";
  $("movieModalTitle").textContent = movie ? "Chỉnh sửa phim" : "Thêm phim mới";
  $("saveMovieBtn").textContent = movie ? "Lưu thay đổi" : "Lưu phim";
  $("movieTitle").value = movie?.title || "";
  $("movieSource").value = movie?.source || "YouTube";
  $("moviePoster").value = movie?.poster || "";
  $("firstEpisodeUrl").value = "";
  $("firstEpisodeUrl").required = !movie;
  $("firstEpisodeUrl").parentElement.querySelector?.(".field-hint");
  openModal("movieModal");
}
function openDetail(id) {
  const movie = findMovie(id);
  if (!movie) return;
  currentDetailId = id;
  $("detailTitle").textContent = movie.title;
  const poster = safeUrl(movie.poster);
  $("detailBody").innerHTML = `
    <div class="detail-summary">${poster ? `<img class="detail-poster" src="${escapeHtml(poster)}" alt="">` : `<div class="detail-poster" style="display:grid;place-items:center;color:#8b86d9;font-size:28px">▶</div>`}
      <div><h3>${escapeHtml(movie.title)}</h3><p>Nguồn: ${escapeHtml(movie.source)}</p><p>${(movie.episodes || []).length} tập đã lưu</p></div>
    </div>
    <div class="episode-heading"><h3>Danh sách tập phim</h3><button class="button button-primary" id="detailAddEpisode">＋ Thêm tập</button></div>
    <div class="episode-list">${(movie.episodes || []).length ? movie.episodes.map((ep, index) => `
      <div class="episode-row"><div class="episode-number">${index + 1}</div><div class="episode-info"><strong>${escapeHtml(ep.label)}</strong><small>${escapeHtml(ep.url)}</small></div>
        <div class="episode-buttons"><button class="mini-btn play" data-episode-action="open" data-id="${escapeHtml(movie.id)}" data-episode="${escapeHtml(ep.id)}">▶ Mở</button><button class="mini-btn delete" data-episode-action="delete" data-id="${escapeHtml(movie.id)}" data-episode="${escapeHtml(ep.id)}">Xóa</button></div>
      </div>`).join("") : `<div class="empty-state compact"><h3>Chưa có tập phim</h3><p>Nhấn “Thêm tập” để lưu URL tập tiếp theo.</p></div>`}</div>`;
  openModal("detailModal");
}
function openEpisodeForm(movieId) {
  const movie = findMovie(movieId);
  if (!movie) return;
  $("episodeForm").reset();
  $("episodeMovieId").value = movieId;
  $("episodeNumber").value = `Tập ${(movie.episodes || []).length + 1}`;
  openModal("episodeModal");
}
async function refreshAfterWrite(message) {
    setSync("Đang lưu dữ liệu...");

    for (let i = 0; i < 6; i++) {
        await new Promise(resolve => setTimeout(resolve, 1500));

        try {
            const result = await jsonp("list");

            if (result && result.ok === true) {
                movies = (result.movies || []).map(movie => ({
                    ...movie,
                    episodes: movie.episodes || []
                }));

                render();
                setSync("Đã đồng bộ", true);
                showToast(message);
                return true;
            }
        } catch (error) {
            // Tiếp tục thử đọc lại dữ liệu
        }
    }

    setSync("Chưa xác minh được dữ liệu");
    showToast("Đã gửi dữ liệu nhưng chưa xác minh được. Vui lòng tải lại danh sách.");
    return false;
}
$("movieForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("movieId").value;
  const title = $("movieTitle").value.trim();
  const source = $("movieSource").value;
  const poster = $("moviePoster").value.trim();
  const firstUrl = $("firstEpisodeUrl").value.trim();
  if (!title) return showToast("Vui lòng nhập tên phim.");
  if (poster && !safeUrl(poster)) return showToast("URL ảnh bìa không hợp lệ.");
  if (!id && !safeUrl(firstUrl)) return showToast("URL tập đầu tiên không hợp lệ.");
  if (id) {
    const movie = findMovie(id);
    if (!movie) return;
    try {
      await sendWrite({action:"updateMovie", id, title, source, poster});
      movie.title = title; movie.source = source; movie.poster = poster;
      closeModal("movieModal"); render(); refreshAfterWrite("Đã gửi yêu cầu cập nhật phim.");
    } catch (e) { showToast("Không gửi được dữ liệu: " + e.message); }
  } else {
    try {
      await sendWrite({action:"addMovie", title, source, poster, firstUrl});
      closeModal("movieModal"); refreshAfterWrite("Đã gửi yêu cầu thêm phim.");
    } catch (e) { showToast("Không gửi được dữ liệu: " + e.message); }
  }
});
$("episodeForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const movieId = $("episodeMovieId").value;
  const label = $("episodeNumber").value.trim();
  const url = $("episodeUrl").value.trim();
  if (!label || !safeUrl(url)) return showToast("Vui lòng nhập tên tập và URL hợp lệ.");
  try {
    await sendWrite({action:"addEpisode", movieId, label, url});
    closeModal("episodeModal"); refreshAfterWrite("Đã gửi yêu cầu thêm tập phim.");
    setTimeout(() => { if (! $("detailModal").hidden) openDetail(movieId); }, 1800);
  } catch (e) { showToast("Không gửi được dữ liệu: " + e.message); }
});
document.addEventListener("click", async (event) => {
  const close = event.target.closest("[data-close]");
  if (close) return closeModal(close.dataset.close);
  const cardAction = event.target.closest("[data-action]");
  if (cardAction) {
    const movie = findMovie(cardAction.dataset.id);
    if (cardAction.dataset.action === "detail") openDetail(cardAction.dataset.id);
    if (cardAction.dataset.action === "edit") openMovieForm(movie);
    if (cardAction.dataset.action === "delete" && movie) {
      if (!confirm(`Xóa phim “${movie.title}” cùng toàn bộ tập đã lưu?`)) return;
      try {
        await sendWrite({action:"deleteMovie", id:movie.id});
        movies = movies.filter(item => item.id !== movie.id);
        render(); refreshAfterWrite("Đã gửi yêu cầu xóa phim và các tập liên quan.");
        if (currentDetailId === movie.id) closeModal("detailModal");
      } catch (e) { showToast("Không gửi được yêu cầu xóa."); }
    }
  }
  const epAction = event.target.closest("[data-episode-action]");
  if (epAction) {
    const movie = findMovie(epAction.dataset.id);
    const episode = movie?.episodes.find(ep => ep.id === epAction.dataset.episode);
    if (!movie || !episode) return;
    if (epAction.dataset.episodeAction === "open") {
      const url = safeUrl(episode.url);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
      else showToast("URL tập phim không hợp lệ.");
    }
    if (epAction.dataset.episodeAction === "delete") {
      if (!confirm(`Xóa ${episode.label}?`)) return;
      try {
        await sendWrite({action:"deleteEpisode", movieId:movie.id, episodeId:episode.id});
        movie.episodes = movie.episodes.filter(ep => ep.id !== episode.id);
        openDetail(movie.id); render(); refreshAfterWrite("Đã gửi yêu cầu xóa tập.");
      } catch (e) { showToast("Không gửi được yêu cầu xóa."); }
    }
  }
  if (event.target.id === "detailAddEpisode") openEpisodeForm(currentDetailId);
});
["addMovieBtn","heroAddBtn","emptyAddBtn"].forEach(id => $(id).addEventListener("click", () => openMovieForm()));
$("searchInput").addEventListener("input", render);
$("sourceFilter").addEventListener("change", render);
$("refreshBtn").addEventListener("click", () => loadMovies());
document.querySelectorAll(".modal-backdrop").forEach(backdrop => backdrop.addEventListener("click", e => {
  if (e.target === backdrop) closeModal(backdrop.id);
}));
document.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelectorAll(".modal-backdrop:not([hidden])").forEach(el => closeModal(el.id));
});
loadMovies();
