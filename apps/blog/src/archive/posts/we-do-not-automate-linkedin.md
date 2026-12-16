---
layout: ../../layouts/Post.astro
title: "Why we do not automate LinkedIn"
date: "2026-12-17"
summary: "We automate our own infrastructure, our calendar and our delivery. The one thing we do by hand is the thing people see: the posts and the comments."
---

We run a small operation and most of it is automated: content gets queued, published
and measured by a cron; the calendar tells us what goes out at 07:00; when someone
comments a keyword, a document is sent.

The comment itself — the reply to another person's post — we write by hand. Every
time.

## Two reasons, and only one of them is legal

The first is the obvious one: LinkedIn's terms prohibit automated activity on
accounts. That is the reason the calendar has a manual column and a manual checklist.

The second is the one that actually matters: **a comment written by a model reads like
a comment written by a model.** It is polite, it is structurally perfect, and it says
nothing you could not have predicted. On a platform that runs on replies, that is the
fastest way to be ignored — or worse, to be seen as a bot.

What we do automate is the part before and after: the queue of posts worth answering,
the criteria for choosing one, and the draft that a person edits. The moment of
publishing stays with a person.

## Where the line sits

```
automatic   queues · reminders · drafts · measurement · delivery
manual      the post · the comment · the reply · the decision to say it
```

The draft is not a finished comment. It is a starting point, and in practice we change
most of it. The value of the draft is not the words: it is that it forces a specific
point of view — a number, a counterexample, or a real question — instead of "great
post".

## The rule we ended up with

> The machine proposes. A person authorises. The operation executes.

That is not only how we run content. It is how we run the whole system: agents
propose actions, permissions and policy decide, and the execution is recorded. The
same boundary applies whether the action is a database migration or a comment under
someone else's post.

We could automate it. We have the pieces. We choose not to, and I think that is the
part that makes the rest worth reading.
