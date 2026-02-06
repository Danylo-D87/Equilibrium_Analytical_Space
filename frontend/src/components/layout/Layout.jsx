import React from 'react';
import { Outlet } from 'react-router-dom';

export const Layout = () => {
    return (
        <div className="min-h-screen bg-background text-text-primary overflow-x-hidden">
            <main className="min-h-screen transition-all duration-300">
                <div className="max-w-[1920px] mx-auto p-8 md:p-12 space-y-12">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
