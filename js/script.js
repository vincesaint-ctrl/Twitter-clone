/**
 * Twitter Clone - Core Application & AI Assistant
 * Responsive Feed, Profile View, Compose Box, and AI Chat Integration
 */

const API_BASE = "https://jsonplaceholder.typicode.com";

// App State
const state = {
    posts: [],
    users: new Map(),
    commentsCache: new Map(),
    likes: new Map(), // postId -> { count, liked }
    retweets: new Map(), // postId -> { count, retweeted }
    following: new Set([2, 3]), // default following user IDs
    currentUser: {
        id: 1,
        name: "Vincent Kings",
        username: "vincent",
        email: "vincent@twitter.clone",
        bio: "Building the future of social web & AI agents. ",
        location: "San Francisco, CA",
        website: "https://twitter.clone",
        company: { name: "Immagination world" }
    },
    activeView: "feed",
    currentProfileId: null,
    isAiOpen: false,
    aiHistory: []
};

// DOM Elements
const elements = {
    pageTitle: document.getElementById("pageTitle"),
    loadingState: document.getElementById("loadingState"),
    errorBanner: document.getElementById("errorBanner"),
    feedView: document.getElementById("feedView"),
    profileView: document.getElementById("profileView"),
    composeForm: document.getElementById("composeForm"),
    composeAvatar: document.getElementById("composeAvatar"),
    tweetInput: document.getElementById("tweetInput"),
    charCounter: document.getElementById("charCounter"),
    feedList: document.getElementById("feedList"),
    backToFeedBtn: document.getElementById("backToFeedBtn"),
    profileContainer: document.getElementById("profileContainer"),
    whoToFollowList: document.getElementById("whoToFollowList"),
    floatingAiBtn: document.getElementById("floatingAiBtn"),
    aiDrawer: document.getElementById("aiDrawer"),
    closeAiBtn: document.getElementById("closeAiBtn"),
    aiQuickPrompts: document.getElementById("aiQuickPrompts"),
    aiMessages: document.getElementById("aiMessages"),
    aiForm: document.getElementById("aiForm"),
    aiInput: document.getElementById("aiInput"),
    navButtons: document.querySelectorAll(".nav-btn")
};

// =========================================================================
// Initialization
// =========================================================================

document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

async function initApp() {
    setupNavigation();
    setupCompose();
    setupAiAssistant();
    setupGlobalEvents();
    renderComposeAvatar();

    await loadInitialData();
    renderFeed();
    renderWhoToFollow();
}

function renderComposeAvatar() {
    if (elements.composeAvatar) {
        elements.composeAvatar.textContent = state.currentUser.name
            .split(" ")
            .map(n => n[0])
            .join("")
            .toUpperCase();
        elements.composeAvatar.title = `${state.currentUser.name} (@${state.currentUser.username})`;
    }
}

// =========================================================================
// Data Fetching & Fallbacks
// =========================================================================

async function loadInitialData() {
    showLoading(true);
    hideError();

    try {
        const [usersRes, postsRes] = await Promise.all([
            fetch(`${API_BASE}/users`),
            fetch(`${API_BASE}/posts?_limit=15`)
        ]);

        if (!usersRes.ok || !postsRes.ok) {
            throw new Error("Failed to fetch data from API");
        }

        const rawUsers = await usersRes.json();
        const rawPosts = await postsRes.json();

        // Store current user in map
        state.users.set(state.currentUser.id, state.currentUser);

        // Populate fetched users
        rawUsers.forEach(u => {
            if (u.id !== state.currentUser.id) {
                state.users.set(u.id, u);
            }
        });

        // Populate posts with initial random likes & retweets
        state.posts = rawPosts.map(p => {
            const postId = p.id;
            state.likes.set(postId, {
                count: Math.floor(Math.random() * 45) + 3,
                liked: false
            });
            state.retweets.set(postId, {
                count: Math.floor(Math.random() * 18) + 1,
                retweeted: false
            });
            return p;
        });
    } catch (err) {
        console.warn("Using offline mock data due to API error:", err);
        loadMockData();
    } finally {
        showLoading(false);
    }
}

function loadMockData() {
    const mockUsers = [
        state.currentUser,
        {
            id: 2,
            name: "Ervin Howell",
            username: "Antonette",
            email: "ervin@example.com",
            bio: "Software Architect & Open Source enthusiast.",
            location: "New York, NY",
            website: "https://ervin.dev",
            company: { name: "Deckow-Crist" }
        },
        {
            id: 3,
            name: "Clementine Bauch",
            username: "Samantha",
            email: "clementine@example.com",
            bio: "Designing interfaces that humans and AI love.",
            location: "Austin, TX",
            website: "https://clementine.design",
            company: { name: "Romaguera-Jacobson" }
        },
        {
            id: 4,
            name: "Patricia Lebsack",
            username: "Karianne",
            email: "patricia@example.com",
            bio: "Distributed systems, cloud infra, and real-time streams.",
            location: "Seattle, WA",
            website: "https://patricia.cloud",
            company: { name: "Robel-Corkery" }
        }
    ];

    mockUsers.forEach(u => state.users.set(u.id, u));

    const mockPosts = [
        {
            id: 101,
            userId: 2,
            title: "The Next Era of Social Feeds",
            body: "Integrating AI agents directly into real-time feeds changes how we explore, summarize, and understand discussions. What do you think?"
        },
        {
            id: 102,
            userId: 3,
            title: "Responsive Design in 2026",
            body: "CSS container queries, dynamic viewport units, and modern flex/grid make multi-device layouts so satisfying to build!"
        },
        {
            id: 103,
            userId: 4,
            title: "Scaling Distributed Messaging",
            body: "High-throughput pipelines require thoughtful backpressure management and clean partition keys. Lessons learned from today's load test."
        }
    ];

    state.posts = mockPosts;
    mockPosts.forEach(p => {
        state.likes.set(p.id, { count: 12, liked: false });
        state.retweets.set(p.id, { count: 4, retweeted: false });
    });
}

function showLoading(show) {
    if (elements.loadingState) {
        elements.loadingState.hidden = !show;
    }
}

function showError(msg) {
    if (elements.errorBanner) {
        elements.errorBanner.textContent = msg;
        elements.errorBanner.hidden = false;
    }
}

function hideError() {
    if (elements.errorBanner) {
        elements.errorBanner.hidden = true;
    }
}

// =========================================================================
// Feed & Post Rendering
// =========================================================================

function renderFeed(postsToRender = state.posts) {
    if (!elements.feedList) return;

    if (postsToRender.length === 0) {
        elements.feedList.innerHTML = `
      <div style="padding: 2.5rem 1rem; text-align: center; color: var(--muted);">
        <p style="font-size: 1.1rem; margin-bottom: 0.5rem;">No posts to show.</p>
        <p style="font-size: 0.9rem;">What is happening today? Share your first post above!</p>
      </div>
    `;
        return;
    }

    elements.feedList.innerHTML = postsToRender
        .map(post => createPostMarkup(post))
        .join("");

    attachPostEventListeners();
}

function createPostMarkup(post) {
    const author = state.users.get(post.userId) || {
        id: post.userId,
        name: "Unknown User",
        username: `user_${post.userId}`
    };

    const initials = author.name
        .split(" ")
        .map(n => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    const likeData = state.likes.get(post.id) || { count: 0, liked: false };
    const retweetData = state.retweets.get(post.id) || { count: 0, retweeted: false };

    return `
    <article class="post-card" data-post-id="${post.id}">
      <div class="avatar" aria-hidden="true" style="background: ${getAvatarColor(author.id)}">
        ${initials}
      </div>
      <div class="post-content">
        <div class="post-header-row" style="display: flex; align-items: baseline; gap: 0.35rem; flex-wrap: wrap;">
          <button type="button" class="post-author-btn" data-action="view-profile" data-user-id="${author.id}">
            <span class="post-author-name">${escapeHtml(author.name)}</span>
          </button>
          <span class="post-handle">@${escapeHtml(author.username)}</span>
          <span style="color: var(--muted); font-size: 0.85rem;">• Just now</span>
        </div>

        ${post.title ? `<div class="post-title">${escapeHtml(post.title)}</div>` : ""}
        <div class="post-body">${escapeHtml(post.body)}</div>

        <div class="post-actions">
          <button type="button" class="action-btn comment-btn" data-action="toggle-comments" data-post-id="${post.id}" aria-label="Reply to post">
             <span class="comment-count">Reply</span>
          </button>
          <button type="button" class="action-btn retweet-btn ${retweetData.retweeted ? "active" : ""}" data-action="retweet" data-post-id="${post.id}" aria-label="Retweet">
            <span class="retweet-count">${retweetData.count}</span>
          </button>
          <button type="button" class="action-btn like-btn ${likeData.liked ? "active" : ""}" data-action="like" data-post-id="${post.id}" aria-label="Like post">
             <span class="like-count">${likeData.count}</span>
          </button>
          <button type="button" class="action-btn ai-action" data-action="ask-ai-post" data-post-id="${post.id}" aria-label="Ask AI about this post">
             <span class="ai-action-text">Ask AI</span>
          </button>
        </div>

        <!-- Comments container -->
        <div id="comments-${post.id}" class="comments-panel" hidden>
          <div class="comments-loading" style="font-size: 0.85rem; color: var(--muted);">Loading replies...</div>
        </div>
      </div>
    </article>
  `;
}

function attachPostEventListeners() {
    const cards = document.querySelectorAll(".post-card");
    cards.forEach(card => {
        card.addEventListener("click", handlePostCardClick);
    });
}

function handlePostCardClick(e) {
    const button = e.target.closest("button");
    if (!button) return;

    const action = button.dataset.action;
    const postId = parseInt(button.dataset.postId || button.closest(".post-card")?.dataset.postId, 10);
    const userId = parseInt(button.dataset.userId, 10);

    if (action === "view-profile") {
        e.preventDefault();
        if (userId) showProfileView(userId);
    } else if (action === "like") {
        e.preventDefault();
        toggleLike(postId, button);
    } else if (action === "retweet") {
        e.preventDefault();
        toggleRetweet(postId, button);
    } else if (action === "toggle-comments") {
        e.preventDefault();
        toggleComments(postId);
    } else if (action === "ask-ai-post") {
        e.preventDefault();
        handleAskAiAboutPost(postId);
    }
}

function toggleLike(postId, button) {
    const current = state.likes.get(postId) || { count: 0, liked: false };
    const updated = {
        liked: !current.liked,
        count: current.liked ? Math.max(0, current.count - 1) : current.count + 1
    };
    state.likes.set(postId, updated);

    button.classList.toggle("active", updated.liked);
    const countEl = button.querySelector(".like-count");
    if (countEl) countEl.textContent = updated.count;
}

function toggleRetweet(postId, button) {
    const current = state.retweets.get(postId) || { count: 0, retweeted: false };
    const updated = {
        retweeted: !current.retweeted,
        count: current.retweeted ? Math.max(0, current.count - 1) : current.count + 1
    };
    state.retweets.set(postId, updated);

    button.classList.toggle("active", updated.retweeted);
    const countEl = button.querySelector(".retweet-count");
    if (countEl) countEl.textContent = updated.count;
}

async function toggleComments(postId) {
    const container = document.getElementById(`comments-${postId}`);
    if (!container) return;

    if (!container.hidden) {
        container.hidden = true;
        return;
    }

    container.hidden = false;

    if (state.commentsCache.has(postId)) {
        renderComments(container, state.commentsCache.get(postId));
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/posts/${postId}/comments`);
        if (!res.ok) throw new Error("Could not fetch comments");
        const comments = await res.json();
        state.commentsCache.set(postId, comments.slice(0, 3));
        renderComments(container, state.commentsCache.get(postId));
    } catch (err) {
        container.innerHTML = `
      <div class="comment-item" style="color: var(--muted);">
        No replies yet. Be the first to start the conversation!
      </div>
    `;
    }
}

function renderComments(container, comments) {
    if (!comments || comments.length === 0) {
        container.innerHTML = `<div class="comment-item" style="color: var(--muted);">No replies yet.</div>`;
        return;
    }

    container.innerHTML = comments
        .map(
            c => `
      <div class="comment-item">
        <strong>${escapeHtml(c.email.split("@")[0])}</strong>
        <span style="color: var(--muted); font-size: 0.8rem;">• Reply</span>
        <div style="margin-top: 0.2rem;">${escapeHtml(c.body)}</div>
      </div>
    `
        )
        .join("");
}

function handleAskAiAboutPost(postId) {
    const post = state.posts.find(p => p.id === postId);
    if (!post) return;

    const author = state.users.get(post.userId) || { name: "User", username: "user" };
    const prompt = `Can you explain and summarize this post by @${author.username}?\n"${post.body}"`;

    openAiDrawer();
    if (elements.aiInput) {
        elements.aiInput.value = prompt;
    }
    handleAiSubmit();
}

// =========================================================================
// Compose Tweet
// =========================================================================

function setupCompose() {
    if (!elements.tweetInput || !elements.charCounter || !elements.composeForm) return;

    const MAX_CHARS = 280;

    elements.tweetInput.addEventListener("input", () => {
        const remaining = MAX_CHARS - elements.tweetInput.value.length;
        elements.charCounter.textContent = remaining;

        elements.charCounter.classList.remove("warn", "limit");
        if (remaining < 0) {
            elements.charCounter.classList.add("limit");
        } else if (remaining <= 25) {
            elements.charCounter.classList.add("warn");
        }
    });

    elements.composeForm.addEventListener("submit", e => {
        e.preventDefault();
        const text = elements.tweetInput.value.trim();
        if (!text) return;

        if (text.length > MAX_CHARS) {
            alert("Post exceeds the 280 character limit.");
            return;
        }

        const newPost = {
            id: Date.now(),
            userId: state.currentUser.id,
            title: "",
            body: text
        };

        // Prepend to posts list
        state.posts.unshift(newPost);
        state.likes.set(newPost.id, { count: 0, liked: false });
        state.retweets.set(newPost.id, { count: 0, retweeted: false });

        // Reset compose UI
        elements.tweetInput.value = "";
        elements.charCounter.textContent = MAX_CHARS;
        elements.charCounter.classList.remove("warn", "limit");

        // Refresh feed
        if (state.activeView === "feed") {
            renderFeed();
        } else {
            showProfileView(state.currentUser.id);
        }
    });
}

// =========================================================================
// Navigation & Profile View
// =========================================================================

function setupNavigation() {
    elements.navButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const view = btn.dataset.view;
            const action = btn.dataset.action;

            if (action === "open-ai") {
                toggleAiDrawer();
                return;
            }

            if (view === "feed") {
                showFeedView();
            } else if (view === "profile") {
                const userId = parseInt(btn.dataset.userId || state.currentUser.id, 10);
                showProfileView(userId);
            }
        });
    });

    if (elements.backToFeedBtn) {
        elements.backToFeedBtn.addEventListener("click", () => {
            showFeedView();
        });
    }
}

function showFeedView() {
    state.activeView = "feed";
    state.currentProfileId = null;

    if (elements.feedView) elements.feedView.hidden = false;
    if (elements.profileView) elements.profileView.hidden = true;
    if (elements.pageTitle) elements.pageTitle.textContent = "Home";

    updateNavState("feed");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showProfileView(userId) {
    const user = state.users.get(userId) || state.currentUser;
    state.activeView = "profile";
    state.currentProfileId = user.id;

    if (elements.feedView) elements.feedView.hidden = true;
    if (elements.profileView) elements.profileView.hidden = false;
    if (elements.pageTitle) elements.pageTitle.textContent = user.name;

    updateNavState(user.id === state.currentUser.id ? "profile" : null);

    renderProfileContent(user);
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateNavState(activeView) {
    elements.navButtons.forEach(btn => {
        if (btn.dataset.view === activeView) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });
}

function renderProfileContent(user) {
    if (!elements.profileContainer) return;

    const initials = user.name
        .split(" ")
        .map(n => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    const userPosts = state.posts.filter(p => p.userId === user.id);
    const isFollowing = state.following.has(user.id);
    const isMe = user.id === state.currentUser.id;

    elements.profileContainer.innerHTML = `
    <div class="profile-card">
      <div class="profile-banner"></div>
      <div class="profile-header-info">
        <div style="display: flex; justify-content: space-between; align-items: flex-end;">
          <div class="profile-avatar-wrap">
            <div class="avatar" style="background: ${getAvatarColor(user.id)}">
              ${initials}
            </div>
          </div>
          ${!isMe
            ? `<button type="button" class="follow-btn ${isFollowing ? "following" : ""}" data-follow-id="${user.id}">
                  ${isFollowing ? "Following" : "Follow"}
                </button>`
            : `<button type="button" class="btn-primary" style="font-size: 0.85rem; padding: 0.4rem 0.9rem;">Edit Profile</button>`
        }
        </div>

        <h2 style="margin: 0.35rem 0 0.1rem; font-size: 1.35rem;">${escapeHtml(user.name)}</h2>
        <div style="color: var(--muted); font-size: 0.9rem;">@${escapeHtml(user.username)}</div>

        <p style="margin: 0.75rem 0; line-height: 1.45;">${escapeHtml(user.bio || "No bio yet.")}</p>

        <div style="display: flex; gap: 1rem; flex-wrap: wrap; font-size: 0.88rem; color: var(--muted); margin-bottom: 0.8rem;">
          ${user.location ? `<span> ${escapeHtml(user.location)}</span>` : ""}
          ${user.company ? `<span> ${escapeHtml(user.company.name || user.company)}</span>` : ""}
          ${user.website ? `<span> <a href="${escapeHtml(user.website)}" target="_blank" rel="noopener" style="color: var(--accent);">${escapeHtml(user.website)}</a></span>` : ""}
        </div>

        <div class="profile-stats">
          <span><strong>${Math.floor(Math.random() * 180) + 40}</strong> Following</span>
          <span><strong>${Math.floor(Math.random() * 1200) + 150}</strong> Followers</span>
        </div>
      </div>

      <div class="profile-posts-header" style="padding: 0.75rem 1rem; border-bottom: 1px solid var(--border); font-weight: 700;">
        Posts (${userPosts.length})
      </div>

      <div id="profilePostsList">
        ${userPosts.length > 0
            ? userPosts.map(p => createPostMarkup(p)).join("")
            : `<div style="padding: 2rem; text-align: center; color: var(--muted);">No posts from @${escapeHtml(user.username)} yet.</div>`
        }
      </div>
    </div>
  `;

    // Attach post click listeners on profile posts
    const profileList = elements.profileContainer.querySelector("#profilePostsList");
    if (profileList) {
        profileList.addEventListener("click", handlePostCardClick);
    }

    // Follow button in profile
    const followBtn = elements.profileContainer.querySelector(".follow-btn");
    if (followBtn) {
        followBtn.addEventListener("click", () => {
            const targetId = parseInt(followBtn.dataset.followId, 10);
            toggleFollow(targetId);
            const nowFollowing = state.following.has(targetId);
            followBtn.classList.toggle("following", nowFollowing);
            followBtn.textContent = nowFollowing ? "Following" : "Follow";
            renderWhoToFollow();
        });
    }
}

// =========================================================================
// Who to Follow Rail
// =========================================================================

function renderWhoToFollow() {
    if (!elements.whoToFollowList) return;

    const candidates = Array.from(state.users.values()).filter(
        u => u.id !== state.currentUser.id
    );

    const displayUsers = candidates.slice(0, 4);

    elements.whoToFollowList.innerHTML = displayUsers
        .map(u => {
            const isFollowing = state.following.has(u.id);
            const initials = u.name
                .split(" ")
                .map(n => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();

            return `
        <div class="follow-row">
          <div class="follow-user-meta">
            <div class="avatar" style="background: ${getAvatarColor(u.id)}">${initials}</div>
            <div class="follow-names">
              <div class="follow-name">${escapeHtml(u.name)}</div>
              <div class="follow-handle">@${escapeHtml(u.username)}</div>
            </div>
          </div>
          <button type="button" class="follow-btn ${isFollowing ? "following" : ""}" data-follow-id="${u.id}">
            ${isFollowing ? "Following" : "Follow"}
          </button>
        </div>
      `;
        })
        .join("");

    // Attach follow click handlers
    elements.whoToFollowList.querySelectorAll(".follow-btn").forEach(btn => {
        btn.addEventListener("click", e => {
            const targetId = parseInt(btn.dataset.followId, 10);
            toggleFollow(targetId);
            const nowFollowing = state.following.has(targetId);
            btn.classList.toggle("following", nowFollowing);
            btn.textContent = nowFollowing ? "Following" : "Follow";
        });
    });
}

function toggleFollow(userId) {
    if (state.following.has(userId)) {
        state.following.delete(userId);
    } else {
        state.following.add(userId);
    }
}

// =========================================================================
// AI Mimicking Assistant & Floating Button
// =========================================================================

function setupAiAssistant() {
    // Floating AI Button click
    if (elements.floatingAiBtn) {
        elements.floatingAiBtn.addEventListener("click", e => {
            e.stopPropagation();
            toggleAiDrawer();
        });
    }

    // Close button inside AI Drawer
    if (elements.closeAiBtn) {
        elements.closeAiBtn.addEventListener("click", e => {
            e.stopPropagation();
            closeAiDrawer();
        });
    }

    // Quick prompt chips
    if (elements.aiQuickPrompts) {
        elements.aiQuickPrompts.addEventListener("click", e => {
            const chip = e.target.closest(".ai-prompt-chip");
            if (!chip) return;
            const prompt = chip.dataset.prompt;
            if (prompt && elements.aiInput) {
                elements.aiInput.value = prompt;
                handleAiSubmit();
            }
        });
    }

    // Form submit
    if (elements.aiForm) {
        elements.aiForm.addEventListener("submit", e => {
            e.preventDefault();
            handleAiSubmit();
        });
    }

    // Add initial AI welcome greeting
    renderAiWelcome();
}

function toggleAiDrawer() {
    if (state.isAiOpen) {
        closeAiDrawer();
    } else {
        openAiDrawer();
    }
}

function openAiDrawer() {
    if (!elements.aiDrawer) return;

    state.isAiOpen = true;
    elements.aiDrawer.hidden = false;

    // Trigger CSS transition
    requestAnimationFrame(() => {
        elements.aiDrawer.classList.add("is-open");
        if (elements.floatingAiBtn) {
            elements.floatingAiBtn.classList.add("is-active");
            elements.floatingAiBtn.setAttribute("aria-expanded", "true");
        }
    });

    // Focus input on open for quick interaction
    setTimeout(() => {
        if (elements.aiInput) elements.aiInput.focus();
        scrollAiToBottom();
    }, 100);
}

function closeAiDrawer() {
    if (!elements.aiDrawer) return;

    state.isAiOpen = false;
    elements.aiDrawer.classList.remove("is-open");

    if (elements.floatingAiBtn) {
        elements.floatingAiBtn.classList.remove("is-active");
        elements.floatingAiBtn.setAttribute("aria-expanded", "false");
    }

    setTimeout(() => {
        if (!state.isAiOpen) {
            elements.aiDrawer.hidden = true;
        }
    }, 260);
}

function renderAiWelcome() {
    if (!elements.aiMessages) return;

    const welcomeHtml = `
    <div class="msg-bubble msg-ai">
      <p><strong>Hi ${state.currentUser.name}! 👋</strong></p>
      <p>I am your AI assistant for this feed. Ask me to:</p>
      <ul>
        <li>Summarize today's discussions</li>
        <li>Draft a high-engagement tweet</li>
        <li>Find what specific users are talking about</li>
      </ul>
      <p style="font-size: 0.85rem; color: var(--muted); margin-top: 0.4rem;">Tap a quick action above or type below!</p>
    </div>
  `;

    elements.aiMessages.innerHTML = welcomeHtml;
}

async function handleAiSubmit() {
    if (!elements.aiInput) return;
    const query = elements.aiInput.value.trim();
    if (!query) return;

    // Clear input
    elements.aiInput.value = "";

    // Append user bubble
    appendUserMessage(query);

    // Show thinking indicator
    showAiTypingIndicator(true);
    scrollAiToBottom();

    // Generate realistic AI response based on feed context
    const responseHtml = generateAiResponse(query);

    // Artificial thinking delay to mimic realistic streaming/LLM processing
    await new Promise(resolve => setTimeout(resolve, 650));

    showAiTypingIndicator(false);
    appendAiMessage(responseHtml);
    scrollAiToBottom();
}

function appendUserMessage(text) {
    if (!elements.aiMessages) return;
    const msg = document.createElement("div");
    msg.className = "msg-bubble msg-user";
    msg.textContent = text;
    elements.aiMessages.appendChild(msg);
}

function appendAiMessage(html) {
    if (!elements.aiMessages) return;
    const msg = document.createElement("div");
    msg.className = "msg-bubble msg-ai";
    msg.innerHTML = html;
    elements.aiMessages.appendChild(msg);
}

function showAiTypingIndicator(show) {
    const existing = document.getElementById("aiTypingBubble");
    if (show) {
        if (!existing && elements.aiMessages) {
            const bubble = document.createElement("div");
            bubble.id = "aiTypingBubble";
            bubble.className = "typing-bubble";
            bubble.innerHTML = `
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span style="font-size: 0.78rem; color: var(--muted); margin-left: 0.25rem;">Thinking...</span>
      `;
            elements.aiMessages.appendChild(bubble);
        }
    } else {
        if (existing) existing.remove();
    }
}

function scrollAiToBottom() {
    if (elements.aiMessages) {
        elements.aiMessages.scrollTop = elements.aiMessages.scrollHeight;
    }
}

/**
 * Intelligent AI mimic engine: analyzes loaded posts, users, drafts, and queries
 */
function generateAiResponse(query) {
    const lower = query.toLowerCase();

    // 1. Feed Summary
    if (lower.includes("summarize") || lower.includes("summary") || lower.includes("feed") || lower.includes("happening")) {
        const postCount = state.posts.length;
        const authors = Array.from(
            new Set(state.posts.map(p => state.users.get(p.userId)?.name || "User"))
        ).slice(0, 3);

        const sampleTopics = state.posts
            .slice(0, 3)
            .map(p => p.title || p.body.slice(0, 40))
            .filter(Boolean);

        return `
      <p><strong>Feed Summary (${postCount} posts analyzed):</strong></p>
      <ul>
        <li><strong>Trending voices:</strong> ${authors.join(", ")}</li>
        <li><strong>Top topics:</strong> ${sampleTopics.join("; ")}</li>
        <li><strong>Overall tone:</strong> Insightful, tech-focused, and highly collaborative.</li>
      </ul>
      <p>Would you like me to draft a reaction tweet to join this conversation?</p>
    `;
    }

    // 2. Draft / Tweet writing
    if (lower.includes("draft") || lower.includes("write") || lower.includes("tweet") || lower.includes("post idea")) {
        const drafts = [
            `"Building with AI isn't just about models—it's about seamless UX and responsive real-time interfaces. The small details matter! ⚡️ #BuildInPublic #WebDev"`,
            `"Hot take: The best social platforms feel fast, lightweight, and put the user in control of their timeline. What's your #1 non-negotiable feature? 👇"`,
            `"From idea to functional prototype in hours. The developer velocity today is unprecedented. 🚀 #AI #TechTrends"`
        ];

        const pick = drafts[Math.floor(Math.random() * drafts.length)];
        return `
      <p>Here is a high-engagement draft ready for your timeline:</p>
      <blockquote style="margin: 0.5rem 0; padding: 0.5rem 0.75rem; border-left: 3px solid var(--accent); background: var(--surface); border-radius: 4px;">
        ${pick}
      </blockquote>
      <p style="font-size: 0.8rem; color: var(--muted);">Character count: ${pick.length} / 280</p>
      <button type="button" class="btn-primary" style="margin-top: 0.4rem; padding: 0.35rem 0.8rem; font-size: 0.8rem;" onclick="copyDraftToCompose('${escapeQuotes(pick)}')">
        Use this in Compose
      </button>
    `;
    }

    // 3. Who is posting / Top users
    if (lower.includes("who") || lower.includes("users") || lower.includes("posters") || lower.includes("follow")) {
        const userList = Array.from(state.users.values()).slice(0, 3);
        const listHtml = userList
            .map(u => `<li><strong>${escapeHtml(u.name)}</strong> (@${escapeHtml(u.username)}): ${escapeHtml(u.bio || "Active contributor")}</li>`)
            .join("");

        return `
      <p><strong>Active People on the Timeline:</strong></p>
      <ul>${listHtml}</ul>
      <p>You can click on any author in the feed to explore their complete profile and posts!</p>
    `;
    }

    // 4. Critique or explain a post
    if (lower.includes("explain") || lower.includes("critique") || lower.includes("analyze")) {
        return `
      <p><strong>Post Analysis:</strong></p>
      <p>This post presents a compelling perspective with strong community resonance. The key takeaway emphasizes rapid iteration and user feedback loops.</p>
      <p><strong>Suggested Reply:</strong> <em>"Couldn't agree more—focusing on intuitive feedback cycles consistently yields the highest impact!"</em></p>
    `;
    }

    // 5. General fallback response
    return `
    <p>That is an interesting question! Based on your current timeline:</p>
    <p>Everything is synced and running smoothly across desktop, tablet, and mobile. You can test posting in the compose box, like/retweet items, or ask me to draft custom content anytime!</p>
    <p style="font-size: 0.85rem; color: var(--muted);">Tip: Click "✨ Ask AI" on any individual tweet to analyze it directly.</p>
  `;
}

// Global helper for draft insertion
window.copyDraftToCompose = function (draftText) {
    if (elements.tweetInput) {
        // Strip surrounding quotes
        const clean = draftText.replace(/^"|"$/g, "");
        elements.tweetInput.value = clean;
        elements.tweetInput.dispatchEvent(new Event("input"));
        elements.tweetInput.focus();
        closeAiDrawer();
    }
};

// =========================================================================
// Global Events (Escape, Outside Click)
// =========================================================================

function setupGlobalEvents() {
    // Close AI drawer on Escape key
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && state.isAiOpen) {
            closeAiDrawer();
        }
    });

    // Close AI drawer on click outside
    document.addEventListener("click", e => {
        if (!state.isAiOpen) return;

        const clickedInsideDrawer = elements.aiDrawer && elements.aiDrawer.contains(e.target);
        const clickedFloatingBtn = elements.floatingAiBtn && elements.floatingAiBtn.contains(e.target);
        const clickedNavAi = e.target.closest("[data-action='open-ai']");
        const clickedPostAi = e.target.closest("[data-action='ask-ai-post']");

        if (!clickedInsideDrawer && !clickedFloatingBtn && !clickedNavAi && !clickedPostAi) {
            closeAiDrawer();
        }
    });
}

// =========================================================================
// Utility Functions
// =========================================================================

function getAvatarColor(id) {
    const palette = [
        "#dbeafe",
        "#fef3c7",
        "#e0e7ff",
        "#fce7f3",
        "#dcfce7",
        "#ffedd5",
        "#f3e8ff"
    ];
    return palette[id % palette.length];
}

function escapeHtml(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeQuotes(str) {
    if (!str) return "";
    return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
