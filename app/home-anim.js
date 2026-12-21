// GSAP entrance & tab-transition animations for the Arora Home window.
(() => {
  if (typeof gsap === "undefined") return;

  gsap.from("aside", {
    y: -18,
    opacity: 0,
    duration: 0.55,
    ease: "power3.out",
  });

  gsap.from([".left-dock", ".quick-dock"], {
    y: 18,
    opacity: 0,
    duration: 0.5,
    delay: 0.08,
    ease: "power3.out",
  });

  gsap.from([".hero-logo", "#wave", "#state", "#hint", "#home form", ".examples button"], {
    y: 14,
    opacity: 0,
    duration: 0.45,
    stagger: 0.055,
    delay: 0.06,
    ease: "power2.out",
    clearProps: "transform",
  });

  const o1 = document.querySelector("#aurora-bg .o1");
  const o2 = document.querySelector("#aurora-bg .o2");
  const o3 = document.querySelector("#aurora-bg .o3");
  if (o1 && o2 && o3) {
    gsap.to(o1, { x: 80, y: 50, scale: 1.15, duration: 8, repeat: -1, yoyo: true, ease: "sine.inOut" });
    gsap.to(o2, { x: -75, y: 65, scale: 1.18, duration: 9.5, repeat: -1, yoyo: true, ease: "sine.inOut" });
    gsap.to(o3, { x: 60, y: -55, scale: 1.12, duration: 7.5, repeat: -1, yoyo: true, ease: "sine.inOut" });
    const burst = () => {
      gsap.fromTo(
        [o1, o2, o3],
        { opacity: 0.34 },
        { opacity: 0.16, duration: 0.9, stagger: 0.08, ease: "power2.out" },
      );
    };
    window.addEventListener("pointerdown", burst);
    document.getElementById("prompt")?.addEventListener("input", burst);
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.tab);
      if (!target) return;
      requestAnimationFrame(() => {
        gsap.fromTo(
          target,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.3, ease: "power2.out", clearProps: "transform" },
        );
      });
    });
  });
})();
