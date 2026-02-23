'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const ScrollToTop = ({ lenis }) => {
  const pathname = usePathname();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, lenis]);

  return null;
};

export default ScrollToTop;
