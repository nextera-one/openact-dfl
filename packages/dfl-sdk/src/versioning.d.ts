import type { VersionLineage } from "@nextera.one/openact-dfl-types";
export declare function bumpLawMajor(version: string): string;
export declare function bumpLawMinor(version: string): string;
export declare function bumpLawPatch(version: string): string;
export declare function bumpArticleMajor(version: string): string;
export declare function bumpArticleMinor(version: string): string;
export declare function bumpArticlePatch(version: string): string;
export declare function attachLineage(currentVersion: string, previousVersion?: string): VersionLineage;
export interface VersionLineageGraph {
    nodes: string[];
    edges: Array<{
        from: string;
        to: string;
    }>;
}
export declare function generateVersionLineageGraph(versions: string[]): VersionLineageGraph;
