import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import { ChevronRight, Home, Building2, X, ArrowUp } from 'lucide-react';
import { useSmoothWheelScroll } from '../../utils/useSmoothScroll';

const MainLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const mainRef = useRef(null);

  useSmoothWheelScroll(mainRef);

  // Auto-close mobile drawer & reset main scroll when user navigates to a new page
  useEffect(() => {
    setMobileMenuOpen(false);
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => {
      setShowScrollTop(el.scrollTop > 320);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't trigger if typing in an input/textarea
      const tag = e.target.tagName.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) {
        if (e.key === 'Escape') {
          e.target.blur();
        }
        return;
      }

      switch (e.key) {
        case 'F4':
          e.preventDefault();
          navigate('/reports/cash-book');
          break;
        case 'F5':
          e.preventDefault();
          navigate('/vouchers/payment');
          break;
        case 'F6':
          e.preventDefault();
          navigate('/vouchers/receipt');
          break;
        case 'F7':
          e.preventDefault();
          navigate('/vouchers/journal');
          break;
        case 'F8':
          e.preventDefault();
          navigate('/vouchers/sales');
          break;
        case 'F9':
          e.preventDefault();
          navigate('/vouchers/purchase');
          break;
        case 'Escape':
          e.preventDefault();
          if (location.pathname !== '/') {
            navigate(-1);
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, location.pathname]);

  // Compute breadcrumb segments
  const pathnames = location.pathname.split('/').filter(x => x);

  const getBreadcrumbLabel = (seg) => {
    return seg
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-[#F5F5F5] text-[#222222]">
          <Header
            onToggleMobileMenu={() => setMobileMenuOpen(prev => !prev)}
            isMobileMenuOpen={mobileMenuOpen}
          />
          <div className="flex flex-1 min-h-0 overflow-hidden relative">
            {/* Desktop Sidebar (hidden on mobile, visible on md and up) */}
            <aside className="hidden md:flex flex-col flex-shrink-0 min-h-0">
              <Sidebar />
            </aside>

            {/* Mobile Sidebar Off-Canvas Drawer */}
            {mobileMenuOpen && (
              <div className="fixed inset-0 z-50 md:hidden flex">
                {/* Backdrop */}
                <div
                  className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
                  onClick={() => setMobileMenuOpen(false)}
                />
                {/* Drawer Container */}
                <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white shadow-2xl z-10 animate-in slide-in-from-left duration-200">
                  {/* Drawer Header */}
                  <div className="p-3 bg-gradient-to-r from-[#061E33] to-[#0A3D62] text-white flex items-center justify-between border-b border-[#082D49]">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 rounded bg-sky-500/20 text-sky-300 flex items-center justify-center border border-sky-400/30">
                        <Building2 className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-bold text-xs tracking-wider font-mono">TALLY GATEWAY</span>
                    </div>
                    <button
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-1 rounded text-sky-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
                      title="Close Menu"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Drawer Navigation List */}
                  <div
                    className="flex-1 overflow-y-auto smooth-scroll-pane"
                    onClick={(e) => {
                      if (e.target.closest('a')) setMobileMenuOpen(false);
                    }}
                  >
                    <Sidebar isMobile />
                  </div>
                </div>
              </div>
            )}

            {/* Main Content Area */}
            <main ref={mainRef} className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto smooth-scroll-pane relative">
              {/* Breadcrumbs */}
                    <div className="no-print bg-white px-3 sm:px-5 py-2 border-b border-[#D6D6D6] flex items-center justify-between text-xs select-none">
                      <div className="flex items-center space-x-1.5 text-gray-500 overflow-x-auto whitespace-nowrap scrollbar-none py-0.5">
                        <Link to="/" className="flex items-center space-x-1 hover:text-[#1976D2] flex-shrink-0">
                          <Home className="w-3.5 h-3.5" />
                          <span>Gateway</span>
                        </Link>
                        {pathnames.map((value, index) => {
                          const to = `/${pathnames.slice(0, index + 1).join('/')}`;
                          const isLast = index === pathnames.length - 1;
                          return (
                            <React.Fragment key={to}>
                              <ChevronRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
                              {isLast ? (
                                <span className="font-semibold text-[#1976D2]">{getBreadcrumbLabel(value)}</span>
                              ) : (
                                <Link to={to} className="hover:text-[#1976D2]">{getBreadcrumbLabel(value)}</Link>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>

                        <div className="text-[11px] text-gray-400 font-mono hidden lg:block flex-shrink-0 ml-2">
                          TallyPrime 4.1 Enterprise &bull; Single-User Edition
                        </div>
                      </div>

                      {/* Content Area */}
                        <div className="flex-1 p-3 sm:p-4 md:p-6 overflow-x-hidden min-w-0">
                          <Outlet />
                        </div>

                        {showScrollTop && (
                          <button
                            type="button"
                            onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                            title="Scroll to top"
                            className="no-print print:hidden fixed bottom-5 right-5 z-30 w-9 h-9 rounded-full bg-[#0A3D62] hover:bg-[#0D47A1] text-white shadow-lg border border-white/20 flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                        )}
                      </main>
                    </div>
                </div>
                );
};

                export default MainLayout;
