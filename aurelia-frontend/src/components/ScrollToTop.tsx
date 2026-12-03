import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** Scrolls to the top on every route change or market switch. */
export default function ScrollToTop() {
    const { pathname, search } = useLocation();
    const prevPathRef = useRef(pathname);
    const prevMarketRef = useRef(new URLSearchParams(search).get('market'));

    useEffect(() => {
        const curMarket = new URLSearchParams(search).get('market');
        const pathChanged = prevPathRef.current !== pathname;
        const marketChanged = prevMarketRef.current !== curMarket;

        if (pathChanged || marketChanged) {
            window.scrollTo(0, 0);
        }

        prevPathRef.current = pathname;
        prevMarketRef.current = curMarket;
    }, [pathname, search]);

    return null;
}