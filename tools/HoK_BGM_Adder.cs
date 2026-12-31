using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HoKBgmAdder
{
    public class MainForm : Form
    {
        private TextBox txtProjectRoot;
        private Button btnBrowseRoot;
        private TextBox txtFile;
        private Button btnBrowseFile;
        private TextBox txtTitle;
        private NumericUpDown numWeight;
        private ComboBox cmbBitrate;
        private CheckBox chkNoCompress;
        private CheckBox chkPush;
        private Button btnRun;
        private TextBox txtLog;
        private Label lblStatus;

        public MainForm()
        {
            Text = "HoK! BGM追加 & デプロイプッシュ ツール";
            Size = new Size(640, 560);
            MinimumSize = new Size(580, 500);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(15, 23, 42);
            ForeColor = Color.FromArgb(241, 245, 249);
            Font = new Font("Yu Gothic UI", 9.5F, FontStyle.Regular);

            var lblHeader = new Label
            {
                Text = "HoK! BGM 追加・軽量化・デプロイ自動化ツール",
                Font = new Font("Yu Gothic UI", 13F, FontStyle.Bold),
                ForeColor = Color.FromArgb(56, 189, 248),
                Location = new Point(20, 14),
                AutoSize = true
            };
            Controls.Add(lblHeader);

            int y = 52;

            // Project Root
            var lblRoot = new Label { Text = "プロジェクトフォルダ:", Location = new Point(20, y + 4), Size = new Size(135, 22) };
            txtProjectRoot = new TextBox
            {
                Location = new Point(160, y),
                Size = new Size(345, 26),
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle,
                Text = DetectProjectRoot()
            };
            btnBrowseRoot = MakeButton("参照...", new Point(515, y - 1), new Size(88, 28), Color.FromArgb(51, 65, 85));
            btnBrowseRoot.Click += BrowseProjectRoot;
            Controls.AddRange(new Control[] { lblRoot, txtProjectRoot, btnBrowseRoot });
            y += 40;

            // Audio File
            var lblFile = new Label { Text = "音声ファイル (必須):", Location = new Point(20, y + 4), Size = new Size(135, 22) };
            txtFile = new TextBox
            {
                Location = new Point(160, y),
                Size = new Size(345, 26),
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle
            };
            btnBrowseFile = MakeButton("ファイル選択", new Point(515, y - 1), new Size(88, 28), Color.FromArgb(2, 132, 199));
            btnBrowseFile.Click += BrowseAudioFile;
            Controls.AddRange(new Control[] { lblFile, txtFile, btnBrowseFile });
            y += 40;

            // Display Title
            var lblTitle = new Label { Text = "表示曲名 (省略可):", Location = new Point(20, y + 4), Size = new Size(135, 22) };
            txtTitle = new TextBox
            {
                Location = new Point(160, y),
                Size = new Size(443, 26),
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle
            };
            var lblTitleHint = new Label
            {
                Text = "※ 空欄の場合はファイル名を曲名として使用します",
                Location = new Point(160, y + 26),
                AutoSize = true,
                Font = new Font("Yu Gothic UI", 8F),
                ForeColor = Color.FromArgb(148, 163, 184)
            };
            Controls.AddRange(new Control[] { lblTitle, txtTitle, lblTitleHint });
            y += 54;

            // Weight
            var lblWeight = new Label { Text = "ランダム再生割合:", Location = new Point(20, y + 4), Size = new Size(135, 22) };
            numWeight = new NumericUpDown
            {
                Location = new Point(160, y),
                Size = new Size(90, 26),
                Minimum = 1,
                Maximum = 100,
                Value = 15,
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.White
            };
            var lblWeightHint = new Label
            {
                Text = "（1〜100、既定: 15）",
                Location = new Point(260, y + 4),
                AutoSize = true,
                ForeColor = Color.FromArgb(148, 163, 184)
            };
            Controls.AddRange(new Control[] { lblWeight, numWeight, lblWeightHint });
            y += 40;

            // Bitrate & Skip Compress
            var lblBitrate = new Label { Text = "軽量化ビットレート:", Location = new Point(20, y + 4), Size = new Size(135, 22) };
            cmbBitrate = new ComboBox
            {
                Location = new Point(160, y),
                Size = new Size(120, 26),
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.White
            };
            cmbBitrate.Items.AddRange(new object[] { "96k", "128k", "192k", "256k" });
            cmbBitrate.SelectedItem = "128k";

            chkNoCompress = new CheckBox
            {
                Text = "軽量化をスキップする",
                Location = new Point(300, y + 2),
                AutoSize = true,
                ForeColor = Color.FromArgb(226, 232, 240)
            };
            chkNoCompress.CheckedChanged += (s, e) => { cmbBitrate.Enabled = !chkNoCompress.Checked; };
            Controls.AddRange(new Control[] { lblBitrate, cmbBitrate, chkNoCompress });
            y += 38;

            // Push checkbox
            chkPush = new CheckBox
            {
                Text = "ビルド後にそのままコミット ＆ origin/main へプッシュする",
                Location = new Point(160, y),
                AutoSize = true,
                Checked = true,
                ForeColor = Color.FromArgb(110, 231, 183),
                Font = new Font("Yu Gothic UI", 9.5F, FontStyle.Bold)
            };
            Controls.Add(chkPush);
            y += 36;

            // Run Button
            btnRun = MakeButton("BGM追加 ＆ ビルド / デプロイ実行", new Point(20, y), new Size(583, 40), Color.FromArgb(16, 185, 129));
            btnRun.Font = new Font("Yu Gothic UI", 10.5F, FontStyle.Bold);
            btnRun.Click += RunAddBgm;
            Controls.Add(btnRun);
            y += 48;

            lblStatus = new Label
            {
                Text = "待機中",
                Location = new Point(20, y),
                AutoSize = true,
                ForeColor = Color.FromArgb(148, 163, 184)
            };
            Controls.Add(lblStatus);
            y += 24;

            // Log output
            txtLog = new TextBox
            {
                Location = new Point(20, y),
                Size = new Size(583, 130),
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BackColor = Color.FromArgb(2, 6, 23),
                ForeColor = Color.FromArgb(226, 232, 240),
                Font = new Font("Consolas", 9F),
                Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right
            };
            Controls.Add(txtLog);

            // Resize handling for right-aligned controls
            AnchorRight(txtProjectRoot);
            AnchorRight(txtFile);
            AnchorRight(txtTitle);
            AnchorRight(btnRun);
            btnBrowseRoot.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnBrowseFile.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        }

        private void AnchorRight(Control c)
        {
            c.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
        }

        private Button MakeButton(string text, Point loc, Size size, Color bg)
        {
            return new Button
            {
                Text = text,
                Location = loc,
                Size = size,
                BackColor = bg,
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Cursor = Cursors.Hand
            };
        }

        private string DetectProjectRoot()
        {
            try
            {
                string dir = AppDomain.CurrentDomain.BaseDirectory;
                for (int i = 0; i < 4; i++)
                {
                    if (File.Exists(Path.Combine(dir, "scripts", "add_bgm.mjs")))
                    {
                        return Path.GetFullPath(dir);
                    }
                    var parent = Directory.GetParent(dir);
                    if (parent == null) break;
                    dir = parent.FullName;
                }
            }
            catch { }
            return AppDomain.CurrentDomain.BaseDirectory;
        }

        private void BrowseProjectRoot(object sender, EventArgs e)
        {
            using (var dlg = new FolderBrowserDialog())
            {
                dlg.Description = "HoK ゲームのプロジェクトフォルダ（scripts/add_bgm.mjs を含むフォルダ）を選択してください";
                dlg.SelectedPath = txtProjectRoot.Text;
                if (dlg.ShowDialog() == DialogResult.OK)
                {
                    txtProjectRoot.Text = dlg.SelectedPath;
                }
            }
        }

        private void BrowseAudioFile(object sender, EventArgs e)
        {
            using (var dlg = new OpenFileDialog())
            {
                dlg.Title = "追加するBGM音声ファイルを選択";
                dlg.Filter = "音声ファイル (*.mp3;*.wav;*.m4a;*.ogg;*.flac)|*.mp3;*.wav;*.m4a;*.ogg;*.flac|すべてのファイル (*.*)|*.*";
                if (dlg.ShowDialog() == DialogResult.OK)
                {
                    txtFile.Text = dlg.FileName;
                    if (string.IsNullOrWhiteSpace(txtTitle.Text))
                    {
                        txtTitle.Text = Path.GetFileNameWithoutExtension(dlg.FileName);
                    }
                }
            }
        }

        private void AppendLog(string line)
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action<string>(AppendLog), line);
                return;
            }
            txtLog.AppendText(line + Environment.NewLine);
        }

        private async void RunAddBgm(object sender, EventArgs e)
        {
            string root = txtProjectRoot.Text.Trim();
            string scriptPath = Path.Combine(root, "scripts", "add_bgm.mjs");
            string audioFile = txtFile.Text.Trim();
            string title = txtTitle.Text.Trim();
            int weight = (int)numWeight.Value;
            string bitrate = cmbBitrate.SelectedItem != null ? cmbBitrate.SelectedItem.ToString() : "128k";
            bool noCompress = chkNoCompress.Checked;
            bool doPush = chkPush.Checked;

            if (!File.Exists(scriptPath))
            {
                MessageBox.Show("scripts\\add_bgm.mjs が見つかりません。\nプロジェクトフォルダを確認してください。", "エラー", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }
            if (string.IsNullOrEmpty(audioFile) || !File.Exists(audioFile))
            {
                MessageBox.Show("有効な音声ファイルを選択してください。", "エラー", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            var args = new StringBuilder();
            args.Append("\"").Append(scriptPath).Append("\" ");
            args.Append("\"").Append(audioFile).Append("\" ");
            if (!string.IsNullOrEmpty(title))
            {
                args.Append("--title \"").Append(title.Replace("\"", "\\\"")).Append("\" ");
            }
            args.Append("--weight ").Append(weight).Append(" ");
            if (noCompress)
            {
                args.Append("--no-compress ");
            }
            else
            {
                args.Append("--bitrate ").Append(bitrate).Append(" ");
            }
            if (doPush)
            {
                args.Append("--push ");
            }

            btnRun.Enabled = false;
            lblStatus.Text = "実行中...";
            lblStatus.ForeColor = Color.FromArgb(250, 204, 21);
            txtLog.Clear();
            AppendLog("> node " + args.ToString());

            int exitCode = await Task.Run(() =>
            {
                try
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = "node",
                        Arguments = args.ToString(),
                        WorkingDirectory = root,
                        UseShellExecute = false,
                        RedirectStandardOutput = true,
                        RedirectStandardError = true,
                        CreateNoWindow = true,
                        StandardOutputEncoding = Encoding.UTF8,
                        StandardErrorEncoding = Encoding.UTF8
                    };

                    using (var proc = new Process())
                    {
                        proc.StartInfo = psi;
                        proc.OutputDataReceived += (s, ev) => { if (ev.Data != null) AppendLog(ev.Data); };
                        proc.ErrorDataReceived += (s, ev) => { if (ev.Data != null) AppendLog("[ERR] " + ev.Data); };
                        proc.Start();
                        proc.BeginOutputReadLine();
                        proc.BeginErrorReadLine();
                        proc.WaitForExit();
                        return proc.ExitCode;
                    }
                }
                catch (Exception ex)
                {
                    AppendLog("[EXCEPTION] " + ex.Message);
                    return -1;
                }
            });

            btnRun.Enabled = true;
            if (exitCode == 0)
            {
                lblStatus.Text = doPush ? "完了！（ビルド＆プッシュ成功）" : "完了！（ビルド成功）";
                lblStatus.ForeColor = Color.FromArgb(110, 231, 183);
                MessageBox.Show(lblStatus.Text, "完了", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            else
            {
                lblStatus.Text = "エラーで終了しました (コード: " + exitCode + ")";
                lblStatus.ForeColor = Color.FromArgb(248, 113, 113);
                MessageBox.Show("処理中にエラーが発生しました。\nログを確認してください。", "エラー", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }
}
