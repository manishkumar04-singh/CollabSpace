
const sidebar = document.getElementById("appSidebar");
const menuBtn = document.getElementById("sidebarMenuBtn");
const closeBtn = document.getElementById("sidebarCloseBtn");
const overlay = document.getElementById("sidebarOverlay");

function openSidebar() {
    sidebar.classList.add("open");
    overlay.classList.add("show");
    document.body.classList.add("sidebar-open");
    menuBtn.setAttribute("aria-expanded", "true");
}

function closeSidebar() {
    sidebar.classList.remove("open");
    overlay.classList.remove("show");
    document.body.classList.remove("sidebar-open");
    menuBtn.setAttribute("aria-expanded", "false");
}

menuBtn.addEventListener("click", openSidebar);
closeBtn.addEventListener("click", closeSidebar);
overlay.addEventListener("click", closeSidebar);

// Close sidebar after selecting a navigation link on mobile
document.querySelectorAll(".sidebar-link").forEach(link => {
    link.addEventListener("click", closeSidebar);
});

// Close with Escape key
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeSidebar();
    }
});
