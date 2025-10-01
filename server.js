//SERVER.JS

const express = require('express');         //framework node.js
const morgan = require('morgan');           //middleware, logger (logs HTTP request info)
const bodyParser = require('body-parser');  //middleware, parses incoming request bodies so you can access form data or JSON data in req.body
const fs = require('fs');                   //loads Node.js built-in FILE SYSTEM module (f/google sheets api), reads/writes files on server
const readline = require('readline');       //loads Node.js built-in READLINE module (f/google sheets api), read input f/command line, line by line
const {google} = require('googleapis');     //loads google apis library, access to google sheets api
const path = require('path');               //added due to path reqd for change/server folder creation, path module f/file and directory path formats

const app = express();

//MIDDLEWARE
app.use(morgan('dev')) 
app.use(bodyParser.json())
app.use(bodyParser.urlencoded({ extended: true }))

//SET VIEWS DIRECTORY & VIEW ENGINE
app.set('views', './views');                //set views directory to ./views, f/template files
app.set('view engine', 'ejs');              //default engine is ejs

//ROUTES (INLINE ROUTING)                   //node server.js & http://localhost:8080

//_GET homepage (initial)
app.get('/', (req, res) => {
    res.render('index');
});

//_GET homepage (redirect)
app.get('/index', (req, res) => {
    res.redirect('/');
});

//_GET method route
app.get('/contact', (req, res) => {         //updated added /contact
    res.render('contact');                  //updated to contact
}); //res.render (vs res.send) sends template output by file name

//_POST method route (google sheets api)
app.post('/thanks', (req, res) => {
    // If modifying these scopes, delete token.json, compared to the quick start example we left off .readonly because we want to write data as well.
    const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

    // The file token.json stores the user's access and refresh tokens, and is
    // created automatically when the authorization flow completes for the first
    // time.
    const TOKEN_PATH = path.join(__dirname, 'server', 'token.json'); //updated for server folder creation

    // Load client secrets from a local file, it is possible that you will need to update the filepath to credentials.json depending on where in your file structure you placed it. 
    fs.readFile(path.join(__dirname, 'server', 'credentials.json'), (err, content) => { //updated for server folder creation
        if (err) return console.log('Error loading client secret file:', err);

        //console.log(`content: `, JSON.parse(content));    //error with first google auth
        const contentString = content.toString();           // convert Buffer to string
        console.log('content:', contentString);

        // Authorize a client with credentials, then call the Google Sheets API.
        //This uses the authorize function below, having passed in the function 'updateSheets' as the callabck. authorize() calls updateSheets once it's authorized and passes those credentials into uppdateSheets. 
        //authorize(JSON.parse(content), updateSheets);     //error with first google auth
        const credentials = JSON.parse(contentString);
        authorize(credentials, updateSheets);
    });

    /**
     * Create an OAuth2 client with the given credentials, and then execute the
     * given callback function.
     */
    function authorize(credentials, callback) {
        //As cmpared to the Quick start ewxample we changed this to credentials.web because this is pulling data from the credentials.json file and the version of that file that google generates for us has 'web' as the object property. 
        const {client_secret, client_id, redirect_uris} = credentials.web;

        const oAuth2Client = new google.auth.OAuth2(
            client_id, client_secret, redirect_uris[0]);

        // Check if we have previously stored a token.
        fs.readFile(TOKEN_PATH, (err, token) => {
            if (err) return getNewToken(oAuth2Client, callback);
            oAuth2Client.setCredentials(JSON.parse(token));

            //calling the callback function which we have set to be 'updateSheets'
            callback(oAuth2Client);
        });
    }

    /**
     * Get and store new token after prompting for user authorization, and then
     * execute the given callback with the authorized OAuth2 client.
     * This function only runs when your token has expired, this function automatically runs to generate you a new one.
     */
    function getNewToken(oAuth2Client, callback) {
        const authUrl = oAuth2Client.generateAuthUrl({
            access_type: 'offline',
            scope: SCOPES,
        });

        console.log('Authorize this app by visiting this url:', authUrl);

        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
        });

        rl.question('Enter the code from that page here: ', (code) => {
            rl.close();
            oAuth2Client.getToken(code, (err, token) => {
                if (err) return console.error('Error while trying to retrieve access token', err);
                oAuth2Client.setCredentials(token);

                // Store the token to disk for later program executions
                fs.writeFile(TOKEN_PATH, JSON.stringify(token), (err) => {
                    if (err) return console.error(err);
                    console.log('Token stored to', TOKEN_PATH);
                });

                callback(oAuth2Client);
            });
        });
    }

    /**
     * This is our function that is getting called as the callback from our authorize function. 
     */
    function updateSheets(auth) {
        const sheets = google.sheets({version: 'v4', auth});
        //This variable will need to be the 'Sheet ID' of the google sheet you created
        const mySpreadsheetId = '1O2UoYUa8zu92SjnH_7Zr1Jxp0k9AiQzIvgRBU3G4-NI'; //SHEET ID

        //this is the basic call to retreive data
        sheets.spreadsheets.values.get({
            spreadsheetId: mySpreadsheetId,
            range: 'Sheet1',
        }, (err, response) => {
            if (err) return console.log('The API returned an error: ' + err);
            const rows = response.data.values;
            //This is setting a variable that is the current number or rows in your sheet, this will be useful so that you can append data on the next row as you need to manually specify which row you want data appended to.
            let existingRowsLength = rows.length;
            if (rows.length) {
                console.log('Returned values');

                // Print the existing sheet data to the terminal.
                rows.map((row) => {
                    console.log(`${row}`);
                });
            } else {
                console.log('No data found.');
            }

            //This section will append data, You will need to specify the values yourself rather than the place holders "1, 2, 3"
            let values = [
                [
                req.body.firstName || "NoFirstName", //https://docs.google.com/spreadsheets/d/1O2UoYUa8zu92SjnH_7Zr1Jxp0k9AiQzIvgRBU3G4-NI/edit?gid=0#gid=0
                req.body.lastName || "NoLastName",
                req.body.email || "NoEmail"
                ],
                //additional rows would go here if you require them
            ];
            const resource = {
                values
            };
            //this is the function to append data, take note of the config variables as you will likely need to update or change them to customize what data you are appending to your sheet
            sheets.spreadsheets.values.update({
                //your spreadsheet
                spreadsheetId: mySpreadsheetId,
                //The range in A1 notation of where you want to append, in this example it is using the current height of your sheet from the previous call to determine where to put the next row
                range: `Sheet1!A${existingRowsLength + 1}`,
                valueInputOption: "USER_ENTERED",
                //This is the value of the variable resourse above that will be populated with the data you want to append to your sheet
                resource
            }, (err, result) => {
                if (err) {
                    //This will be firing if there was an error posting data, you should decide what you want to happen for the user on the front end if this happens and make it happen here. Most likely you will want tthem to stay on the same page and show them some sort of message. 
                    console.log(`Sheets update error: `, err);
                } else {
                    console.log(`Result: `, result);
                    //This else statement will only be getting fired if you connected to the API correctly, posted your data and got a response back. This is the scenario where you will want to then forward your user on to the thanks page. 
                    res.render('thanks', { contact: req.body})
                }
            })

        });
    }
});

//GOOGLE, basic route handler to handle request (first attempt to authorize...)
app.get('/sheets-auth', (req, res) => {
    console.log('sheets auth raw request', req);
    res.status(200).send("Sheets auth connected to this route");
});

/*_POST method route (REPLACED W/GOOGLE SHEET API)
app.post('/thanks', (req, res) => {             //updated added /thanks
    res.render('thanks', { contact: req.body}); //updated thanks & {info}
});
*/

//_CATCH and handle remaining (404 handler)
app.use((req, res) => {                         //updated: errors w/express@5.1.0 beta
  res.status(404).send('Whoops, page not found 404');
});

//START SERVER
app.listen(8080, () => {
    console.log('listening at http://localhost:8080');
});
//node server.js





/*
FUNCTION CHECK PASS 20251001 !

GOOGLE SHEETS API
https://docs.google.com/spreadsheets/d/1O2UoYUa8zu92SjnH_7Zr1Jxp0k9AiQzIvgRBU3G4-NI/edit?gid=0#gid=0

TOKEN
4/0AVGzR1DYabodliIpPJthBRik0dV4Naq_2RAR5pL4OkZ2arHkI7h-Oq_gVuzFwaOLz7SWDA














*/
