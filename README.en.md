# MoDou for DeepSeek Harness

Read MoDou novels in the DSH right sidebar: have an AI read along with you, leave paragraph comments, and ask the DSH agent to revise a chapter — then save it back to MoDou.

- Version: **0.0.1**
- Requires: DeepSeek Harness 0.2+ and a MoDou account
- MoDou: <https://www.墨斗.cn>
- Issues: <https://github.com/yotto-intel/modou_dsh_plugin/issues>

## Features

### Bookshelf and reading

- The shelf lists the public novels of the account that owns your key.
- Three reading themes — default, eye-friendly and hardcore (dark terminal style) — plus adjustable font size (13–22). Preferences are remembered.
- Four mutually exclusive AI drawers on the right: **Summary / Roast / Companion / Character group chat**.
- Opening a chapter generates a summary and a roast automatically; both can be turned off in Settings.

### Paragraph comments

- Click any paragraph (or the comment icon at its end) to read and write comments.
- One comment per reader per paragraph, shown with your DSH nickname.
- Comments are visible to everyone who holds a key for the book. The author deletes them in MoDou's comment manager; the plugin does not delete.

### Ask the agent to revise a chapter

- Click **用Agent精修本章** on a chapter page.
- With a read-write key, the plugin opens (or creates) the book's DSH session and writes the chapter to a draft file. The agent edits that file; the plugin syncs it into the editor.
- Click **保存到墨斗** to update the chapter. Every save creates a history version.
- Read-only keys are asked to create a read-write key first.
- Revision writes the draft into the current DSH session's workspace; if it reports no working directory, open the plugin from a session that has one.
- Only chapters can be saved for now; settings and other content will follow.

### Keys

- AI calls use your own DSH model and do not consume MoDou word quota.
- **Read-only** keys can browse, comment and use AI reading features.
- **Read-write** keys can save chapter edits and require a MoDou membership; when membership expires, the key automatically becomes read-only.

## Install

Plugins are installed per DSH profile: the web build and the desktop app are separate profiles, so install once in each.

### From GitHub (available now)

1. Open <https://github.com/yotto-intel/modou_dsh_plugin> and choose **Code → Download ZIP**.
2. Extract it to a permanent folder — the plugin loads from this folder later.
3. Open DSH's **Plugins** page (under Settings), choose **Add plugin / Install from local folder**, and select the extracted folder (the one containing `package.json`).
4. Enable the plugin and restart DSH.

### From the plugin marketplace (after listing)

1. Paste this into the DSH chat and send:

   ```
   dsh plugin --profile web add https://github.com/AwesomeHou/dsh-plugin-marketplace
   ```

   Use `desktop` instead of `web` for the desktop app.

2. Restart DSH, open the marketplace, search for **墨斗** and install it.
3. Restart DSH again.

## First run

1. Open <https://www.墨斗.cn/#/dsh-plugin>, sign in and click **创建密钥**:
   - read-only: free;
   - read-write: membership;
   - the key is shown once — copy it.
2. In DSH, click **墨斗** at the bottom of the left sidebar, then **设置**.
3. The endpoint is usually pre-filled (`https://www.墨斗.cn/api/mcp`). Paste the key, click **保存**, then **连接**.
4. Go back to the shelf and open a novel.

## Making a novel visible

The plugin only shows public novels:

1. Open the MoDou writing desk → **基础信息**.
2. Scroll to the bottom and turn on **在 DeepSeek Harness 插件上公开**.
3. Refresh the plugin shelf.

Novels uploaded from local files are not shown in the plugin.

## FAQ

**The shelf is empty.**
Check that the key's account has public novels and that the public switch is on; then refresh the shelf.

**The plugin disappeared after switching clients.**
Plugins are per profile. Install it once in the web build and once in the desktop app.

**There is no 墨斗 button in the left sidebar.**
Make sure the plugin is enabled and restart DSH. The button sits at the bottom of the left sidebar, near Settings.

**Connection fails.**
Check that the key is complete and not disabled or revoked. A read-write key also requires an active membership.

**Clicking 用Agent精修本章 opens a dialog.**
You are using a read-only key. Create a read-write key on the MoDou page and replace it in the plugin settings.

**The revision session will not open.**
If the old session was archived or is no longer valid, the plugin removes the mapping and creates a new session; click again.

**AI does not respond.**
AI runs on your local DSH model. Confirm the model is available in DSH, then reopen the chapter.

## Data and privacy

- The key is stored in the local DSH plugin settings and sent to MoDou only for authentication; it is not written into chat.
- Novels, chapters and comments live in MoDou. Drafts are written only to `.modou-drafts` in your local workspace.
- AI requests go from your local DSH to the model you configured.

## Known limitations

- The reading panel occupies the right sidebar; widen it or use full screen for more room.
- One comment per reader per paragraph, and comments cannot be deleted inside the plugin.
- Chapter revision only; settings and character editing are not available yet.
- AI quality depends on the DSH model you use.

## License

[MIT](LICENSE)
