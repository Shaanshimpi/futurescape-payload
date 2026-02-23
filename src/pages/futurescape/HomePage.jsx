'use client';
import React from 'react';
import Hero from '@/components/futurescape/sections/Hero';
import About from '@/components/futurescape/sections/About';
import Workflow from '@/components/futurescape/sections/Workflow';
import Projects from '@/components/futurescape/sections/Projects';
import Gallery from '@/components/futurescape/sections/Gallery';
import Vision from '@/components/futurescape/sections/Vision';
import Footer from '@/components/futurescape/sections/Footer';
import FullScreenMenu from '@/components/futurescape/FullScreenMenu';

const HomePage = () => {
  return (
    <>
      <Hero />
      <About />
      <Workflow />
      <FullScreenMenu />
      <Projects />
      <Gallery />
      <Vision />
      <Footer />
    </>
  );
};

export default HomePage;
