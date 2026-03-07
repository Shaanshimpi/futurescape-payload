'use client';
import React, { useRef, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import Preloader from '@/components/futurescape/Preloader';
import Navbar from '@/components/futurescape/Navbar';
import TransitionPortal from '@/components/futurescape/TransitionPortal';
import ScrollToTop from '@/components/futurescape/ScrollToTop';

gsap.registerPlugin(ScrollTrigger);

export default function FrontendShell({ children }) {
  const lenisRef = useRef(null);
  const mainContentRef = useRef(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.5,
    });
    
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    
    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);

    const handleInitialLoad = () => {
      const timer = setTimeout(() => {
        setIsInitialLoad(false);
        gsap.to(mainContentRef.current, {
          opacity: 1,
          duration: 1.2,
          ease: 'power3.inOut',
          onComplete: () => {
            ScrollTrigger.refresh();
          }
        });
      }, 2500);
      return () => clearTimeout(timer);
    };

    handleInitialLoad();

    return () => {
      lenis.destroy();
    };
  }, []);

  const isAuth = pathname === '/auth';
  const isDashboard = pathname?.startsWith('/dashboard');
  const shouldShowNavbar = !isAuth && !isDashboard;

  return (
    <div className="w-full bg-white text-black min-h-screen">
      <Preloader isLoading={isInitialLoad} />

      <div 
        ref={mainContentRef} 
        className={`relative transition-opacity duration-700 ${isInitialLoad ? 'opacity-0' : 'opacity-100'}`}
      >
        <TransitionPortal lenis={lenisRef.current} />
        {shouldShowNavbar && <Navbar />}
        <ScrollToTop lenis={lenisRef.current} />
        {children}
      </div>
    </div>
  );
}
