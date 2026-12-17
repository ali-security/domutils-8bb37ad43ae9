import {
    getInnerHTML,
    getOuterHTML,
    getText,
    textContent,
    innerText,
} from "./";
import { parseDocument } from "htmlparser2";
import { Element, Text } from "domhandler";
import fixture from "./__fixtures__/fixture";

describe("stringify", () => {
    const deeplyNested = parseDocument(
        `${"<div>".repeat(20_000)}a<br><!-- b --><script>c</script>`,
    ).children;

    describe("getOuterHTML", () => {
        it("Correctly renders the outer HTML", () => {
            expect(getOuterHTML(fixture[1])).toBe(
                '<tag1 id="asdf" class="class1"> <script>text</script> <!-- comment --> <tag2> text </tag2></tag1>',
            );
        });
    });

    describe("getInnerHTML", () => {
        it("Correctly renders the inner HTML", () => {
            expect(getInnerHTML(fixture[1])).toBe(
                " <script>text</script> <!-- comment --> <tag2> text </tag2>",
            );
        });
    });

    describe("getText", () => {
        it("Correctly renders the text content", () => {
            expect(getText(fixture[1])).toBe(" text   text ");
        });

        it("Handles deeply nested nodes", () => {
            expect(getText(deeplyNested)).toBe("a\nc");
        });
    });

    describe("textContent", () => {
        it("Correctly renders the text content", () => {
            expect(textContent(fixture[1])).toBe(" text   text ");
        });

        it("Handles deeply nested nodes", () => {
            expect(textContent(deeplyNested)).toBe("ac");
        });

        it("Skips nodes appended while the text is read", () => {
            const text = new Text("");
            const bold = new Element("b", {}, [text]);
            const paragraph = new Element("p", {}, [bold, new Text("C")]);
            Object.defineProperty(text, "data", {
                get() {
                    bold.children.push(new Text("B"));
                    paragraph.children.push(new Text("D"));
                    return "A";
                },
            });
            expect(textContent(paragraph)).toBe("AC");
        });

        it.each([
            ["at the start", "", ""],
            ["after earlier text", "<p>before</p>", "before"],
        ])("Joins the text of a wide child list %s", (_, before, text) => {
            const items = Array.from({ length: 1100 }, (_, index) => index);
            const document = parseDocument(
                `${before}<div>${items.map((index) => `<b>${index}</b>`).join("")}</div>`,
            );
            const nodes = before ? document.children : document.children[0];
            expect(textContent(nodes)).toBe(text + items.join(""));
        });
    });

    describe("innerText", () => {
        it("Correctly renders the text content", () => {
            expect(innerText(fixture[1])).toBe("    text ");
        });

        it("Handles deeply nested nodes", () => {
            expect(innerText(deeplyNested)).toBe("a");
        });
    });
});
