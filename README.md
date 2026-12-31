<div align="center">

<img src="https://raw.githubusercontent.com/Evirtual/articles/main/src/icons/index.png" width="112" alt="">

# Posts

Short posts about my projects, ready to copy

[**Open them**](https://posts.edgarasneverdauskas.com/) · [Articles](https://articles.edgarasneverdauskas.com/) · [Arcade](https://arcade.edgarasneverdauskas.com/)

</div>

Copy-ready posts for Ko-fi, Facebook, Instagram and LinkedIn, with the pictures to go with them.
Live at https://posts.edgarasneverdauskas.com (not indexed by search engines). Same design as
[Articles](https://articles.edgarasneverdauskas.com): the build copies the stylesheet, script and fonts
from `../articles/docs/assets` (or the older `../articles-site/docs/assets`), and each post takes its project's theme the way an article does.

## Add or change a post

1. Edit `content/posts.json`. Pictures go in `images/`.
2. Run `node build.mjs`. It writes `index.html`, and refuses to build if a text is missing or over its
   platform's limit, or a picture is missing. A post can have a newer dated version: a `refined` block with `built`, `date`, `summary` and `text`.
3. Commit and push. GitHub Pages publishes `main`.

Limits: Ko-fi 700 (measured on Ko-fi's Description box), Instagram 2,200, LinkedIn 3,000,
Facebook 63,206.
