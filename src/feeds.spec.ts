// Runs tests for feeds

import { getFeed } from "./feeds";
import fs from "fs";
import path from "path";
import { parseDocument } from "htmlparser2";

const documents = path.join(__dirname, "__fixtures__", "Documents");

describe("getFeed", () => {
    for (const name of fs.readdirSync(documents)) {
        test(name, async () => {
            const file = await fs.promises.readFile(
                path.join(documents, name),
                "utf8",
            );
            const document = parseDocument(file, { xmlMode: true });
            const feed = getFeed(document.children);

            expect(feed).toMatchSnapshot();
        });
    }

    test("treats a nested item as part of the outer one", () => {
        const n = 100;
        const xml = `<rss><channel>${"<item><title>i</title>".repeat(n)}${'<media:content url="u" />'.repeat(n)}${"</item>".repeat(n)}</channel></rss>`;
        const feed = getFeed(parseDocument(xml, { xmlMode: true }).children);

        expect(feed?.items).toHaveLength(1);
        expect(feed?.items[0].media).toHaveLength(n);
    });

    test("treats a nested entry as part of the outer one", () => {
        const n = 100;
        const xml = `<feed>${"<entry><title>e</title>".repeat(n)}${'<media:content url="u" />'.repeat(n)}${"</entry>".repeat(n)}</feed>`;
        const feed = getFeed(parseDocument(xml, { xmlMode: true }).children);

        expect(feed?.type).toBe("atom");
        expect(feed?.items).toHaveLength(1);
        expect(feed?.items[0].media).toHaveLength(n);
    });

    test("takes the outermost items in HTML mode", () => {
        // In HTML mode, the unclosed metadata element contains the items.
        const xml =
            '<rss><channel><atom:link href="self" /><item><title>first</title><media:group><media:content url="one" /></media:group><item><title>nested</title><media:content url="two" /></item></item><item><title>last</title></item></channel></rss>';
        const feed = getFeed(parseDocument(xml).children);

        expect(feed?.items.map((item) => item.title)).toStrictEqual([
            "first",
            "last",
        ]);
        expect(feed?.items[0].media).toHaveLength(2);
    });
});
