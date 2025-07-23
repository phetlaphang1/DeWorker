/**
 * Extracts the username and status ID from an X (formerly Twitter) URL using a regular expression.
 * This function parses the URL string directly and does not attempt to
 * access the content of the webpage, which is typically blocked by
 * browser security policies (CORS) and website-specific restrictions.
 *
 * @param {string} url The X (Twitter) URL string.
 * @returns {object|null} An object containing 'username' and 'statusId' if found,
 * otherwise null.
 */
function extractXUrlInfo(url) {
    try {
        // Regular expression to match the pattern /username/status/statusId
        // Group 1 captures the username, Group 2 captures the status ID.
        const regex = /\/([a-zA-Z0-9_]+)\/status\/(\d+)/;
        const match = url.match(regex);

        if (match && match.length === 3) {
            const username = match[1];
            const statusId = match[2];
            return { username, statusId };
        } else {
            console.warn("URL format not recognized for extraction:", url);
            return null;
        }
    } catch (error) {
        console.error("Error parsing URL:", error);
        return null;
    }
}

// --- Example Usage ---

// Example 1: Valid X URL
const url1 = "https://x.com/layer2garden/status/1945018517327421865";
const info1 = extractXUrlInfo(url1);
if (info1) {
    console.log(`URL 1 - Username: ${info1.username}, Status ID: ${info1.statusId}`);
} else {
    console.log(`URL 1 - Could not extract information.`);
}