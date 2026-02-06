import React from 'react';
import { cn } from '../../utils';

const Skeleton = ({ className, ...props }) => {
    return (
        <div
            className={cn("animate-pulse bg-zinc-800/50 rounded-md", className)}
            {...props}
        />
    );
};

export default Skeleton;
