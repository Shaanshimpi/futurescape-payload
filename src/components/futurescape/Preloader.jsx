'use client';
import React, { useLayoutEffect, useRef, useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import gsap from 'gsap';

const images = [
  '/images/loadingImages/loading_img1.avif', 
  '/images/loadingImages/loading_img2.avif', 
  '/images/loadingImages/loading_img3.avif', 
  '/images/loadingImages/loading_img4.avif', 
  '/images/loadingImages/loading_img5.avif', 
  '/images/loadingImages/loading_img6.avif', 
  '/images/loadingImages/loading_img7.avif'
];

const Preloader = ({ isLoading }) => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const bgImageRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const tl = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!mounted) return;
    const ctx = gsap.context(() => {
      gsap.set(bgImageRef.current, { opacity: 0 });

      const interval = setInterval(() => {
        setIndex(prev => (prev + 1) % images.length);
      }, 150);

      const chars = textRef.current.querySelectorAll('.char');
      tl.current = gsap.timeline();
      
      tl.current.fromTo(chars, 
        { y: "115%", opacity: 0 },
        { 
          y: "0%", 
          opacity: 1, 
          duration: 1.2, 
          ease: "power4.out", 
          stagger: 0.08,
        }
      );

      gsap.to(bgImageRef.current, {
        opacity: 0.4,
        duration: 1.2,
        delay: 0.5,
        ease: "power2.inOut"
      });

      return () => clearInterval(interval);
    }, containerRef);

    return () => ctx.revert();
  }, [mounted]);

  useLayoutEffect(() => {
    if (!mounted) return;
    if (!isLoading) {
      const ctx = gsap.context(() => {
        gsap.to(containerRef.current, {
          opacity: 0,
          duration: 0.4, 
          ease: "power2.in",
          onComplete: () => {
            if (containerRef.current) containerRef.current.style.display = 'none';
          }
        });
      }, containerRef);
      return () => ctx.revert();
    }
  }, [isLoading, mounted]);

  if (!mounted || typeof document === 'undefined') return null;

  return ReactDOM.createPortal(
    <div 
      ref={containerRef} 
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black overflow-hidden h-screen w-full top-0 left-0"
    >
      <div ref={bgImageRef} className="absolute inset-0 z-0">
         <img 
           src={images[index]} 
           alt="preloader" 
           className="w-full h-full object-cover"
         />
      </div>

      <div ref={textRef} className="relative z-10 flex overflow-hidden">
        {"FUTURESCAPE".split("").map((char, i) => (
          <div key={i} className="overflow-hidden px-1">
            <span id='loading_txt' className="char inline-block text-[6vw] text-white leading-none">
              {char}
            </span>
          </div>
        ))}
      </div>
    </div>,
    document.body
  );
};

export default Preloader;
