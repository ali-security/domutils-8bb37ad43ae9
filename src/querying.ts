import { isTag, hasChildren, Element, AnyNode, ParentNode } from "domhandler";

/**
 * Search a node and its children for nodes passing a test function. If `node` is not an array, it will be wrapped in one.
 *
 * @category Querying
 * @param test Function to test nodes on.
 * @param node Node to search. Will be included in the result set if it matches.
 * @param recurse Also consider child nodes.
 * @param limit Maximum number of nodes to return.
 * @returns All nodes passing `test`.
 */
export function filter(
    test: (elem: AnyNode) => boolean,
    node: AnyNode | AnyNode[],
    recurse = true,
    limit: number = Infinity,
): AnyNode[] {
    return find(test, Array.isArray(node) ? node : [node], recurse, limit);
}

/**
 * Search an array of nodes and their children for nodes passing a test function.
 *
 * @category Querying
 * @param test Function to test nodes on.
 * @param nodes Array of nodes to search.
 * @param recurse Also consider child nodes.
 * @param limit Maximum number of nodes to return.
 * @returns All nodes passing `test`.
 */
export function find(
    test: (elem: AnyNode) => boolean,
    nodes: AnyNode[] | ParentNode,
    recurse: boolean,
    limit: number,
): AnyNode[] {
    const result: AnyNode[] = [];

    if (!recurse) {
        const searchedNodes = Array.isArray(nodes) ? nodes : [nodes];
        // Read indices and the live length, as the stack below reads them.
        for (let i = 0; i < searchedNodes.length; i++) {
            const elem = searchedNodes[i];
            if (!test(elem)) continue;
            result.push(elem);
            if (--limit <= 0) break;
        }
        return result;
    }
    /** Stack of the arrays we are looking at. */
    const nodeStack: AnyNode[][] = [Array.isArray(nodes) ? nodes : [nodes]];
    /** Stack of the indices within the arrays. */
    const indexStack = [0];

    for (;;) {
        const top = nodeStack.length - 1;

        // First, check if the current array has any more elements to look at.
        if (indexStack[top] >= nodeStack[top].length) {
            // If we have no more arrays to look at, we are done.
            if (indexStack.length === 1) {
                return result;
            }

            // Otherwise, remove the current array from the stack.
            nodeStack.pop();
            indexStack.pop();

            // Loop back to the start to continue with the next array.
            continue;
        }

        const elem = nodeStack[top][indexStack[top]++];

        if (test(elem)) {
            result.push(elem);
            if (--limit <= 0) return result;
        }

        if (hasChildren(elem) && elem.children.length > 0) {
            /*
             * Add the children to the stack. We are depth-first, so this is
             * the next array we look at.
             */
            indexStack.push(0);
            nodeStack.push(elem.children);
        }
    }
}

/**
 * Finds the first element inside of an array that matches a test function. This is an alias for `Array.prototype.find`.
 *
 * @category Querying
 * @param test Function to test nodes on.
 * @param nodes Array of nodes to search.
 * @returns The first node in the array that passes `test`.
 * @deprecated Use `Array.prototype.find` directly.
 */
export function findOneChild<T>(
    test: (elem: T) => boolean,
    nodes: T[],
): T | undefined {
    return nodes.find(test);
}

/**
 * Finds one element in a tree that passes a test.
 *
 * @category Querying
 * @param test Function to test nodes on.
 * @param nodes Node or array of nodes to search.
 * @param recurse Also consider child nodes.
 * @returns The first node that passes `test`.
 */
export function findOne(
    test: (elem: Element) => boolean,
    nodes: AnyNode[] | ParentNode,
    recurse = true,
): Element | null {
    const searchedNodes = Array.isArray(nodes) ? nodes : [nodes];
    for (let i = 0; i < searchedNodes.length; i++) {
        const node = searchedNodes[i];
        if (isTag(node) && test(node)) return node;
        if (!(recurse && hasChildren(node))) continue;
        const { children } = node;
        if (children.length > 0) {
            const found = findOneNested(test, children, 1);
            if (found) return found;
        }
    }

    return null;
}

/**
 * `findOne` that recurses for the first levels of nesting only.
 *
 * @param test Function to test nodes on.
 * @param nodes Array of nodes to search.
 * @param depth Number of levels above `nodes` that were searched recursively.
 * @returns The first node that passes `test`.
 */
function findOneNested(
    test: (elem: Element) => boolean,
    nodes: AnyNode[],
    depth: number,
): Element | null {
    if (depth > 256) {
        // Continue with an explicit stack of child lists, innermost last.
        const nodeStack: AnyNode[][] = [nodes];
        const indexStack = [0];
        while (nodeStack.length > 0) {
            const top = nodeStack.length - 1;
            const list = nodeStack[top];
            if (indexStack[top] >= list.length) {
                nodeStack.pop();
                indexStack.pop();
                continue;
            }
            const node = list[indexStack[top]++];
            if (isTag(node) && test(node)) return node;
            if (!hasChildren(node)) continue;
            const { children } = node;
            if (children.length > 0) {
                nodeStack.push(children);
                indexStack.push(0);
            }
        }
        return null;
    }

    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (isTag(node) && test(node)) return node;
        if (!hasChildren(node)) continue;
        const { children } = node;
        if (children.length > 0) {
            const found = findOneNested(test, children, depth + 1);
            if (found) return found;
        }
    }

    return null;
}

/**
 * Checks if a tree of nodes contains at least one node passing a test.
 *
 * @category Querying
 * @param test Function to test nodes on.
 * @param nodes Array of nodes to search.
 * @returns Whether a tree of nodes contains at least one node passing the test.
 */
export function existsOne(
    test: (elem: Element) => boolean,
    nodes: AnyNode[] | ParentNode,
): boolean {
    return findOne(test, nodes) !== null;
}

/**
 * Search an array of nodes and their children for elements passing a test function.
 *
 * Same as `find`, but limited to elements and with less options, leading to reduced complexity.
 *
 * @category Querying
 * @param test Function to test nodes on.
 * @param nodes Array of nodes to search.
 * @returns All nodes passing `test`.
 */
export function findAll(
    test: (elem: Element) => boolean,
    nodes: AnyNode[] | ParentNode,
): Element[] {
    const result = [];
    const nodeStack = [Array.isArray(nodes) ? nodes : [nodes]];
    const indexStack = [0];

    for (;;) {
        const top = nodeStack.length - 1;

        if (indexStack[top] >= nodeStack[top].length) {
            if (nodeStack.length === 1) {
                return result;
            }

            // Otherwise, remove the current array from the stack.
            nodeStack.pop();
            indexStack.pop();

            // Loop back to the start to continue with the next array.
            continue;
        }

        const elem = nodeStack[top][indexStack[top]++];

        if (isTag(elem) && test(elem)) result.push(elem);

        if (hasChildren(elem) && elem.children.length > 0) {
            indexStack.push(0);
            nodeStack.push(elem.children);
        }
    }
}
