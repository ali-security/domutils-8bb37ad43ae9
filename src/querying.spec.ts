import { AnyNode, Element, isTag } from "domhandler";
import { parseDocument } from "htmlparser2";
import {
    existsOne,
    filter,
    find,
    findAll,
    findOne,
    findOneChild,
} from "./querying";
import { ElementType } from "domelementtype";

describe("querying", () => {
    const manyNodesWide = parseDocument(
        `<body>${"<div></div>".repeat(200_000)}Text</body>`,
    );
    const someDeepNodes = parseDocument(
        `<body><div><div></div></div><div><p></p></div></body>`,
    );

    describe("find", () => {
        it("should accept many children without RangeError", () =>
            expect(
                find(
                    (elem) => elem.type === ElementType.Tag,
                    manyNodesWide,
                    true,
                    Infinity,
                ),
            ).toHaveLength(200_001));

        it("should read lists by index when not recursing", () => {
            const nodes = [...someDeepNodes.children];
            Object.defineProperty(nodes, Symbol.iterator, {
                *value() {},
            });
            expect(find(() => true, nodes, false, 1)).toStrictEqual(
                someDeepNodes.children,
            );
        });

        it("should respect limit", () =>
            expect(
                find(
                    (elem) => elem.type === ElementType.Tag,
                    manyNodesWide,
                    true,
                    20,
                ),
            ).toHaveLength(20));

        it("should find text nodes", () =>
            expect(
                find(
                    (elem) => elem.type === ElementType.Text,
                    manyNodesWide,
                    true,
                    Infinity,
                ),
            ).toHaveLength(1));
    });

    describe("findAll", () => {
        it("should accept many children without RangeError", () => {
            expect(
                findAll((elem) => elem.name === "div", manyNodesWide),
            ).toHaveLength(200_000);
        });
    });

    describe("filter", () => {
        it("should accept many children without RangeError", () =>
            expect(
                filter((elem) => elem.type === ElementType.Tag, manyNodesWide),
            ).toHaveLength(200_001));

        it("should turn a single node into an array", () =>
            expect(
                filter(
                    (elem) => elem.type === ElementType.Tag,
                    manyNodesWide.children[0],
                ),
            ).toHaveLength(200_001));
    });

    describe("findOneChild", () => {
        it("should find elements", () =>
            expect(
                findOneChild(
                    (elem) => isTag(elem) && elem.name === "body",
                    manyNodesWide.children,
                ),
            ).toBe(manyNodesWide.children[0]));

        it("should only query direct children", () =>
            expect(
                findOneChild(
                    (elem) => isTag(elem) && elem.name === "div",
                    manyNodesWide.children,
                ),
            ).toBeUndefined());
    });

    describe("findOne", () => {
        it("searches deeply nested nodes without overflowing", () => {
            const nodes = parseDocument(`${"<div>".repeat(20_000)}<p></p>`);
            expect(findOne(() => false, nodes)).toBeNull();
            let visited = 0;
            const found = findOne((node) => {
                visited++;
                return node.name === "p";
            }, nodes);
            expect(found).toBeTruthy();
            expect(visited).toBe(20_001);
        });

        it("closes every open list when the callback throws", () => {
            const error = new Error("callback");
            for (const depth of [1, 300]) {
                const nodes = parseDocument(
                    `${"<div>".repeat(depth)}<a><b><c><p></p>`,
                );
                expect(() =>
                    findOne((element) => {
                        if (element.name === "p") throw error;
                        return false;
                    }, nodes),
                ).toThrow(error);
            }
        });

        it("should find elements", () =>
            expect(
                findOne(
                    (elem) => elem.name === "body",
                    manyNodesWide.children,
                    true,
                ),
            ).toBe(manyNodesWide.children[0]));

        it("should find elements in children", () =>
            expect(
                findOne(
                    (elem) => elem.name === "div",
                    manyNodesWide.children,
                    true,
                ),
            ).toBe((manyNodesWide.children[0] as Element).children[0]));

        it("should find elements in children in any branch", () =>
            expect(
                findOne(
                    (elem) => elem.name === "p",
                    someDeepNodes.children,
                    true,
                ),
            ).toBeTruthy());

        it("should not find elements in children if recurse is false", () =>
            expect(
                findOne((elem) => elem.name === "div", manyNodesWide, false),
            ).toBeNull());

        it("should return `null` if nothing is found", () =>
            expect(findOne(() => false, manyNodesWide)).toBeNull());
    });

    describe("existsOne", () => {
        it("searches deeply nested nodes without overflowing", () => {
            const nodes = parseDocument(`${"<div>".repeat(20_000)}<p></p>`);
            expect(existsOne(() => false, nodes)).toBe(false);
            let visited = 0;
            const isFound = existsOne((node) => {
                visited++;
                return node.name === "p";
            }, nodes);
            expect(isFound).toBeTruthy();
            expect(visited).toBe(20_001);
        });

        it("reads each child list once, above and below the depth switch", () => {
            for (const depth of [1, 300]) {
                const nodes = parseDocument(`${"<div>".repeat(depth)}<p></p>`);
                let parent = nodes.children[0] as Element;
                while ((parent.children[0] as Element).name === "div") {
                    parent = parent.children[0] as Element;
                }
                const { children } = parent;
                let reads = 0;
                Object.defineProperty(parent, "children", {
                    get: () => {
                        reads++;
                        return children;
                    },
                });
                expect(
                    existsOne((element) => element.name === "p", nodes),
                ).toBe(true);
                expect(reads).toBe(1);
            }
        });

        it("visits a sibling that the callback appends", () => {
            const nodes = parseDocument("<a></a>");
            const [appended] = parseDocument("<b></b>").children;
            const isFound = existsOne((element) => {
                if (element.name === "a") nodes.children.push(appended);
                return element.name === "b";
            }, nodes);
            expect(isFound).toBe(true);
        });

        it("throws on a hole before a match", () => {
            const [match] = parseDocument("<b></b>").children;
            const nodes: AnyNode[] = [];
            nodes[1] = match;
            expect(() => existsOne(() => true, nodes)).toThrow(TypeError);
        });

        it("should find elements", () =>
            expect(
                existsOne((elem) => elem.name === "body", manyNodesWide),
            ).toBeTruthy());

        it("should find elements in children", () =>
            expect(
                existsOne(
                    (elem) => elem.name === "div",
                    manyNodesWide.children,
                ),
            ).toBeTruthy());

        it("should return `false` if nothing is found", () =>
            expect(existsOne(() => false, manyNodesWide)).toBeFalsy());
    });
});
