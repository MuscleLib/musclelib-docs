// API reference: navigation drawer and highlight of the section being read.
document.addEventListener("DOMContentLoaded", () => {
  const navigationDrawer = document.getElementById("offcanvasNested");
  const navigationToggle = document.querySelector(".docs-menu-trigger");

  if (navigationDrawer && navigationToggle) {
    navigationDrawer.addEventListener("show.bs.offcanvas", () => {
      navigationToggle.setAttribute("aria-expanded", "true");
    });

    navigationDrawer.addEventListener("hidden.bs.offcanvas", () => {
      navigationToggle.setAttribute("aria-expanded", "false");
    });
  }

  const sectionLinks = Array.from(
    document.querySelectorAll('.nested-link[href^="#item-"]:not([data-bs-toggle="collapse"])'),
  );

  const setActiveSectionLink = (link) => {
    sectionLinks.forEach((sectionLink) => {
      sectionLink.classList.toggle("active", sectionLink === link);
      if (sectionLink === link) {
        sectionLink.setAttribute("aria-current", "location");
      } else {
        sectionLink.removeAttribute("aria-current");
      }
    });

    const parentCollapse = link.closest(".collapse");
    if (
      parentCollapse &&
      !parentCollapse.classList.contains("show") &&
      typeof bootstrap !== "undefined"
    ) {
      bootstrap.Collapse.getOrCreateInstance(parentCollapse, { toggle: false }).show();
    }

    localStorage.setItem("activeLink", link.getAttribute("href"));
  };

  const activeLinkId = localStorage.getItem("activeLink");
  const savedActiveLink = sectionLinks.find(
    (link) => link.getAttribute("href") === activeLinkId,
  );

  if (savedActiveLink) {
    setActiveSectionLink(savedActiveLink);
    document.querySelector(activeLinkId)?.scrollIntoView({ behavior: "smooth" });
  }

  if ("IntersectionObserver" in window) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries.filter((entry) => entry.isIntersecting);
        visibleSections.sort(
          (first, second) => second.intersectionRatio - first.intersectionRatio,
        );

        const activeLink = sectionLinks.find(
          (link) => link.hash === `#${visibleSections[0]?.target.id}`,
        );
        if (activeLink) setActiveSectionLink(activeLink);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: [0, 0.1, 0.25, 0.5, 1] },
    );

    sectionLinks.forEach((link) => {
      const target = document.querySelector(link.getAttribute("href"));
      if (target) sectionObserver.observe(target);
    });
  }

  sectionLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      setActiveSectionLink(link);
      const targetId = link.getAttribute("href");
      if (!targetId) return;

      const target = document.querySelector(targetId);
      if (target) target.scrollIntoView({ behavior: "smooth" });

      // Close the drawer on mobile after navigation
      const offcanvasEl = document.getElementById("offcanvasNested");
      if (offcanvasEl && window.innerWidth < 992 && typeof bootstrap !== "undefined") {
        const instance = bootstrap.Offcanvas.getInstance(offcanvasEl);
        if (instance) instance.hide();
      }
    });
  });
});
