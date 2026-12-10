import React from "react";

function Unknown({ pageType }: { pageType?: string }) {
    return <div className="flex justify-center items-center flex-col">
        <h1>An error occured while fetching {pageType || "element"}</h1>
        <p>Try again or Search for something else?</p>
    </div>
}


function NotFound({ pageType }: { pageType?: string }) {
    return <div className="flex justify-center items-center flex-col h-screen w-screen">
        <h1>The {pageType || "element"} does not exist</h1>
        <p>Search for something else?</p>
    </div>
}

export default function IfPageError({ children, error, pageType }: { children: React.JSX.Element, error?: number, pageType?: string }) {
    switch (error) {
        case undefined:
            return children;
        case 404:
            return NotFound({ pageType })
        default:
            break;
    }
}