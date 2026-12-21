// GSAP Gemini-style animated aurora gradient backdrop + reactive event bursts.
(() => {
  if (typeof gsap === "undefined") return;
  const o1 = document.querySelector("#aurora-bg .o1");
  const o2 = document.querySelector("#aurora-bg .o2");
  const o3 = document.querySelector("#aurora-bg .o3");
  if (!o1 || !o2 || !o3) return;

  gsap.to(o1, {
    x: 90,
    y: 55,
    scale: 1.18,
    duration: 7,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut",
  });
  gsap.to(o2, {
    x: -85,
    y: 70,
    scale: 1.22,
    duration: 8.5,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut",
  });
  gsap.to(o3, {
    x: 70,
    y: -60,
    scale: 1.15,
    duration: 6.5,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut",
  });

  const pulse = () => {
    gsap.fromTo(
      [o1, o2, o3],
      { opacity: 0.72 },
      { opacity: 0.42, duration: 0.9, stagger: 0.08, ease: "power2.out" },
    );
  };

  window.addEventListener("pointerdown", pulse);
  const view = document.getElementById("view");
  if (view) {
    new MutationObserver(() => {
      pulse();
      const targets = view.querySelectorAll(".tour-stage, .copy, .sum");
      if (!targets.length) return;
      gsap.fromTo(
        targets,
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.36,
          stagger: 0.035,
          ease: "power2.out",
          clearProps: "transform,opacity",
        },
      );
    }).observe(view, { childList: true });
  }
})();
