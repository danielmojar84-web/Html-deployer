const express = require('express');
const fileUpload = require('express-fileupload');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(fileUpload());

// Ensure websites folder exists
const websitesDir = path.join(__dirname, 'websites');
if (!fs.existsSync(websitesDir)) fs.mkdirSync(websitesDir);

// Serve main upload page
app.get('/', (req, res) => {
  res.send(`
    <h1>HTML Deployer</h1>
    <form action="/deploy" method="POST" enctype="multipart/form-data">
      <label>Web Name:</label><br>
      <input type="text" name="webname" required><br><br>
      <label>Upload Zip:</label><br>
      <input type="file" name="siteZip" accept=".zip" required><br><br>
      <button type="submit">Deploy</button>
    </form>
  `);
});

// Handle deployment
app.post('/deploy', async (req, res) => {
  const webname = req.body.webname;
  if (!req.files || !req.files.siteZip) return res.send('No file uploaded.');
  if (!webname) return res.send('Webname required.');

  const zipFile = req.files.siteZip;
  const sitePath = path.join(websitesDir, webname);

  // Prevent duplicate webnames
  if (fs.existsSync(sitePath)) return res.send('Webname already exists.');

  // Save zip temporarily
  const tempPath = path.join(__dirname, `${webname}.zip`);
  await zipFile.mv(tempPath);

  try {
    const zip = new AdmZip(tempPath);
    const entries = zip.getEntries();

    // Check for index.html
    const indexExists = entries.some(e => e.entryName.endsWith('index.html'));
    if (!indexExists) {
      fs.unlinkSync(tempPath);
      return res.send('index.html not found in zip.');
    }

    // Extract zip
    zip.extractAllTo(sitePath, true);
    fs.unlinkSync(tempPath);

    res.send(`Website deployed successfully! Access it at <a href="/${webname}">/${webname}</a>`);
  } catch (err) {
    fs.unlinkSync(tempPath);
    res.send('Error processing zip file.');
  }
});

// Serve deployed websites
app.use('/:webname', (req, res, next) => {
  const sitePath = path.join(websitesDir, req.params.webname);
  if (!fs.existsSync(sitePath)) return res.status(404).send('Website not found.');
  express.static(sitePath)(req, res, next);
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
                             
