import React, { useEffect, useRef } from "react";

export function InteractiveGridBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const mouseActiveRef = useRef(0); // Smooth interpolation value for mouse presence (0 to 1)

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    // Set up standard responsive sizing with high-DPI support
    const handleResize = () => {
      if (!canvas || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      width = rect.width;
      height = rect.height;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.scale(dpr, dpr);
    };

    // Initialize dimensions
    handleResize();

    // Use ResizeObserver for highly precise layout container tracking
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    let mouseOnScreen = false;

    const handleMouseMove = (e: MouseEvent) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      mouseRef.current.targetX = e.clientX - rect.left;
      mouseRef.current.targetY = e.clientY - rect.top;
      mouseOnScreen = true;
    };

    const handleMouseLeave = () => {
      mouseOnScreen = false;
    };

    // Wire up listeners to the window for robust tracking over any z-indexed elements
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("mouseleave", handleMouseLeave);

    // Grid spacing details
    const GRID_GAP = 30; // 30px uniform grid spacing
    const HOVER_RADIUS = 160; // Influence circle radius for mouse pointer interaction

    // Continuous render loop at 60fps utilizing requestAnimationFrame
    const render = () => {
      if (!ctx || width === 0 || height === 0) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      const centerX = width / 2;
      const centerY = height / 2;
      const maxDistance = Math.hypot(centerX, centerY) || 1;

      // Soft interpolation for current mouse cursor coordinate drawing
      const mouse = mouseRef.current;
      mouse.x += (mouse.targetX - mouse.x) * 0.15;
      mouse.y += (mouse.targetY - mouse.y) * 0.15;

      // Decay or increase active status if mouse is present on viewport
      if (mouseOnScreen) {
        mouseActiveRef.current = Math.min(1, mouseActiveRef.current + 0.05);
      } else {
        mouseActiveRef.current = Math.max(0, mouseActiveRef.current - 0.04);
      }

      // Iterate over layout columns and rows to render precise dots
      for (let x = GRID_GAP / 2; x < width; x += GRID_GAP) {
        for (let y = GRID_GAP / 2; y < height; y += GRID_GAP) {
          // 1. Math-based Vignette: brightest at outer corners, fading into darkness in middle
          const distFromCenter = Math.hypot(x - centerX, y - centerY);
          const normalizedDist = Math.min(1, distFromCenter / maxDistance);
          // Apply a non-linear power curve scaling
          const vignetteFactor = Math.pow(normalizedDist, 1.6);
          
          // Base opacity range: quiet minimal center is ~0.02, corners are ~0.20
          const baseOpacity = 0.02 + 0.18 * vignetteFactor;
          // Base radius range: tiny inside, slightly larger at edges
          const baseRadius = 0.7 + 0.7 * vignetteFactor;

          // 2. Interactive proximity wave
          let finalOpacity = baseOpacity;
          let finalRadius = baseRadius;

          if (mouseActiveRef.current > 0.01) {
            const distToMouse = Math.hypot(x - mouse.x, y - mouse.y);
            if (distToMouse < HOVER_RADIUS) {
              const hoverPower = 1 - distToMouse / HOVER_RADIUS;
              // Weighted proximity curve: much sharper closer to current pointer
              const proximityGlow = Math.pow(hoverPower, 2.5) * mouseActiveRef.current;

              // Raise up properties towards brilliant Electric Lime highlight state
              finalOpacity = baseOpacity + (0.95 - baseOpacity) * proximityGlow;
              finalRadius = baseRadius + (2.6 - baseRadius) * proximityGlow;
            }
          }

          // Draw the pixel-perfect dot
          ctx.beginPath();
          ctx.arc(x, y, finalRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(223, 255, 0, ${finalOpacity})`; // Electric Lime Color in RGB (223, 255, 0)
          ctx.fill();
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    // Kick off animation loop
    render();

    // Cleanup logic to prevent any memory leaks on component unmount
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <div 
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-hidden mix-blend-screen"
      style={{ opacity: 0.35 }}
      id="interactive-canvas-grid-bg"
    >
      <canvas 
        ref={canvasRef} 
        className="block w-full h-full"
      />
    </div>
  );
}
